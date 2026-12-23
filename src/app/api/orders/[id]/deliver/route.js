import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { shopScopedWhere } from "@/lib/shop-access";
import { disputeHeld } from "@/lib/orders";
import { deliveryState, serialiseState } from "@/lib/order-delivery";
import { recordOrderEvent } from "@/lib/order-events";

export const dynamic = "force-dynamic";

export async function POST(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const order = await prisma.order.findFirst({
    where: { id, ...shopScopedWhere(user.id) },
    select: {
      id: true,
      shopId: true,
      delivered: true,
      refundedAt: true,
      claimToken: true,
      disputeId: true,
      disputeClosedAt: true,
      shop: { select: { ownerId: true } },
    },
  });
  if (!order) return fail("Unknown order", 404);
  // Stays with the owner, also for roles that may retry deliveries: it tells every plugin never to run the order,
  // so it can skip a delivery the buyer paid for, and only the owner answers for that.
  if (order.shop.ownerId !== user.id) return fail("Only the shop owner can mark an order delivered", 403);
  if (order.refundedAt) return fail("This order was refunded, so it is never delivered", 409);
  if (order.delivered) return fail("This order is already delivered", 409);
  if (disputeHeld(order)) return fail("This order is held while its payment is disputed. Wait until Stripe closes the dispute.", 409);

  const at = new Date();
  const state = deliveryState(order.claimToken);
  const marked = await prisma.order.updateMany({
    where: { id: order.id, delivered: false, refundedAt: null, claimToken: order.claimToken },
    data: {
      delivered: true,
      deliveredAt: at,
      claimToken: serialiseState({ parts: state.parts, manual: { by: user.id, at: at.toISOString() } }),
      deliveryError: null,
    },
  });
  if (marked.count !== 1) return fail("The order changed in the meantime. Reload the page and check it again.", 409);

  console.info(`order ${order.id} of shop ${order.shopId} marked delivered by hand by user ${user.id}`);
  await recordOrderEvent({ orderId: order.id, shopId: order.shopId, type: "manual", detail: user.id });
  return ok({ delivered: true, delivered_at: Math.floor(at.getTime() / 1000) });
}
