// "Retry delivery": clears the error a plugin reported and lets the next poll hand the order out again at once. An
// order whose claimed delivery failed on the server is only handed out again from here, and then runs all its
// commands again.
// It only ever touches an order that is still waiting: a delivered, refunded or disputed order is refused, and the
// write repeats that condition, so it can never turn a delivered order back into a pending one (no double delivery).
import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { NOT_HELD, disputeHeld } from "@/lib/orders";
import { recordOrderEvent } from "@/lib/order-events";
import { clearFailures } from "@/lib/order-delivery";
import { ROLE_DENIED, shopForCapability } from "@/lib/shop-roles";

export const dynamic = "force-dynamic";

export async function POST(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  if (typeof id !== "string" || !id || id.length > 80) return fail("Unknown order", 404);
  const order = await prisma.order.findUnique({
    where: { id },
    select: { id: true, shopId: true, delivered: true, refundedAt: true, disputeId: true, disputeClosedAt: true, claimToken: true },
  });
  if (!order) return fail("Unknown order", 404);
  const access = await shopForCapability(order.shopId, user.id, "deliveries", { id: true });
  if (!access.shop) return fail("Unknown order", 404);
  if (access.denied) return fail(ROLE_DENIED, 403);

  if (order.refundedAt) return fail("This order was refunded, so it is never delivered", 409);
  if (order.delivered) return fail("This order is already delivered", 409);
  if (disputeHeld(order)) return fail("This order is held while its payment is disputed. Wait until Stripe closes the dispute.", 409);

  const { count } = await prisma.order.updateMany({
    where: { id: order.id, shopId: order.shopId, delivered: false, refundedAt: null, claimToken: order.claimToken, AND: [NOT_HELD] },
    data: { deliveryError: null, lastAttemptAt: null, claimToken: clearFailures(order.claimToken) },
  });
  if (count !== 1) return fail("The order changed in the meantime. Reload the page and check it again.", 409);

  await recordOrderEvent({ orderId: order.id, shopId: order.shopId, type: "requeued", detail: user.id });
  return ok({ requeued: true });
}
