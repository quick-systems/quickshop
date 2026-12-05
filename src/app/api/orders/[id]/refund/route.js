import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { getStripe, isStripeConfigured } from "@/lib/stripe";
import { findAccountForUser } from "@/lib/stripe-accounts";
import { shopScopedWhere } from "@/lib/shop-access";
import { logRefundFailure, refundAlreadyDone, refundFailureMessage, refundPayment } from "@/lib/refunds";

export const dynamic = "force-dynamic";

export async function POST(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  if (!isStripeConfigured()) return fail("Payments are not configured", 503);

  const { id } = await params;
  const order = await prisma.order.findFirst({
    where: { id, ...shopScopedWhere(user.id) },
    select: {
      id: true,
      price: true,
      paymentIntentId: true,
      refundedAt: true,
      shop: { select: { ownerId: true } },
    },
  });

  if (!order) return fail("Unknown order", 404);
  if (order.refundedAt) return fail("This order has already been refunded", 409);
  if (!order.paymentIntentId || Number(order.price) <= 0) {
    return fail("This order has no payment to refund", 422);
  }

  const seller = await findAccountForUser(order.shop.ownerId, { scope: "public" });
  if (!seller) return fail("No connected Stripe account for this shop", 409);

  try {
    await refundPayment(getStripe(), {
      paymentIntentId: order.paymentIntentId,
      stripeAccount: seller,
      idempotencyKey: `order-refund-${order.id}`,
    });
  } catch (e) {
    if (!refundAlreadyDone(e)) {
      logRefundFailure(e, order.id);
      return fail(refundFailureMessage(e), 502);
    }
  }

  await prisma.order.updateMany({ where: { id: order.id, refundedAt: null }, data: { refundedAt: new Date() } });
  return ok({ refunded: true });
}
