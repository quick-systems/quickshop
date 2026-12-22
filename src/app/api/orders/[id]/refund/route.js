import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { getStripe, isStripeConfigured } from "@/lib/stripe";
import { findAccountForUser } from "@/lib/stripe-accounts";
import { shopScopedWhere } from "@/lib/shop-access";
import { logRefundFailure, refundAlreadyDone, refundAttemptKey, refundFailureMessage, refundOutcomeUncertain, refundPayment, refundRetry, refundSettled } from "@/lib/refunds";
import { creditRefunds } from "@/lib/billing-documents";
import { mailBuyerRefund } from "@/lib/buyer-mail";
import { ROLE_DENIED, roleCan, shopRole } from "@/lib/shop-roles";

export const dynamic = "force-dynamic";

export async function POST(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  if (!isStripeConfigured()) return fail("Payments are not configured", 503);

  const { id } = await params;
  // The dashboard sends one attempt id per refund it tries, and keeps it while it retries an unconfirmed one.
  const body = await request.json().catch(() => null);
  const order = await prisma.order.findFirst({
    where: { id, ...shopScopedWhere(user.id) },
    select: {
      id: true,
      shopId: true,
      price: true,
      currency: true,
      customerEmail: true,
      paymentIntentId: true,
      refundedAt: true,
      shop: { select: { ownerId: true, name: true } },
    },
  });

  if (!order) return fail("Unknown order", 404);
  if (!roleCan(await shopRole(order.shopId, user.id), "refunds")) return fail(ROLE_DENIED, 403);
  if (order.refundedAt) return fail("This order has already been refunded", 409);
  if (!order.paymentIntentId || Number(order.price) <= 0) {
    return fail("This order has no payment to refund", 422);
  }

  const seller = await findAccountForUser(order.shop.ownerId, { scope: "public" });
  if (!seller) return fail("No connected Stripe account for this shop", 409);

  // The order is marked before Stripe is asked, so the plugin cannot claim it while the refund runs. A refund
  // Stripe does not confirm releases it again; one that went through after all still arrives as charge.refunded.
  const heldAt = new Date();
  const { count } = await prisma.order.updateMany({ where: { id: order.id, refundedAt: null }, data: { refundedAt: heldAt } });
  if (!count) return fail("This order has already been refunded", 409);

  try {
    await refundPayment(getStripe(), {
      paymentIntentId: order.paymentIntentId,
      stripeAccount: seller,
      idempotencyKey: refundAttemptKey(order.id, body?.attempt),
    });
  } catch (e) {
    // When Stripe's answer is lost the refund may still have gone through, and its charge.refunded may already
    // have been handled while the order was held (the webhook sees refundedAt set and records nothing). So the
    // payment is read before the hold is released, and once more after, so a refund finishing in between is
    // recorded here if the webhook missed it.
    const uncertain = !refundAlreadyDone(e) && refundOutcomeUncertain(e);
    const settled = () => uncertain && refundSettled(getStripe(), { paymentIntentId: order.paymentIntentId, stripeAccount: seller });
    if (!refundAlreadyDone(e) && !(await settled())) {
      await prisma.order.updateMany({ where: { id: order.id, refundedAt: heldAt }, data: { refundedAt: null } });
      if (await settled()) {
        await prisma.order.updateMany({ where: { id: order.id, refundedAt: null }, data: { refundedAt: new Date() } });
      } else {
        logRefundFailure(e, order.id);
        // same: the request may still be running, so the next try reuses this attempt; new: the next try needs a new one.
        return NextResponse.json(
          { error: true, message: refundFailureMessage(e), retry: refundRetry(e) },
          { status: 502 }
        );
      }
    }
  }

  const creditNotes = await creditRefunds(getStripe(), { paymentIntentId: order.paymentIntentId, stripeAccount: seller }).catch((e) => {
    console.error(`credit note for order ${order.id} failed:`, e?.code ?? e?.message ?? e);
    return [];
  });
  if (count) await mailBuyerRefund(getStripe(), { order, shopName: order.shop.name, stripeAccount: seller, creditNotes });
  return ok({ refunded: true });
}
