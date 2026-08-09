import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { getStripe, isStripeConfigured } from "@/lib/stripe";
import { findAccountByEmail } from "@/lib/stripe-accounts";
import { shopScopedWhere } from "@/lib/shop-access";

export const dynamic = "force-dynamic";

/** Refunds a paid order through Stripe (on the seller's connected account). */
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
      shop: { select: { owner: { select: { email: true } } } },
    },
  });

  if (!order) return fail("Unknown order", 404);
  if (order.refundedAt) return fail("This order has already been refunded", 409);
  if (!order.paymentIntentId || Number(order.price) <= 0) {
    return fail("This order has no payment to refund", 422);
  }

  const seller = await findAccountByEmail(order.shop.owner?.email);
  if (!seller) return fail("No connected Stripe account for this shop", 409);

  try {
    await getStripe().refunds.create(
      { payment_intent: order.paymentIntentId, refund_application_fee: true },
      { stripeAccount: seller }
    );
  } catch (e) {
    console.error("refund failed:", e);
    return fail("Stripe could not process the refund", 502);
  }

  await prisma.order.update({ where: { id: order.id }, data: { refundedAt: new Date() } });
  return ok({ refunded: true });
}
