import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { shopScopedWhere } from "@/lib/shop-access";
import { disputeHeld } from "@/lib/orders";
import { deliveryState, serialiseState } from "@/lib/order-delivery";

export const dynamic = "force-dynamic";

/**
 * The shop owner marks an order delivered by hand: one the plugin cannot
 * deliver (too large, or recorded across servers before orders were split) or
 * one the seller handed out themselves. The plugin never runs its commands
 * afterwards, not even from its queue, because a later claim is answered
 * already delivered. Who did it and when is kept on the order.
 */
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
      claimToken: serialiseState({ ...state, manual: { by: user.id, at: at.toISOString() } }),
    },
  });
  if (marked.count !== 1) return fail("The order changed in the meantime. Reload the page and check it again.", 409);

  console.info(`order ${order.id} of shop ${order.shopId} marked delivered by hand by user ${user.id}`);
  return ok({ delivered: true, delivered_at: Math.floor(at.getTime() / 1000) });
}
