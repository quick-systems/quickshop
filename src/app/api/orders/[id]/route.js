import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { shopScopedWhere } from "@/lib/shop-access";
import { disputeState, heldByDispute } from "@/lib/orders";
import { deliveryState, splitParts, unroutable } from "@/lib/order-delivery";
import { ROLE_DENIED, roleCan, seesBuyerEmail, shopRole } from "@/lib/shop-roles";

export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const order = await prisma.order.findFirst({
    where: { id, ...shopScopedWhere(user.id) },
    select: {
      id: true,
      shopId: true,
      productName: true,
      actions: true,
      items: true,
      nickname: true,
      customerEmail: true,
      serverIp: true,
      price: true,
      currency: true,
      delivered: true,
      deliveredAt: true,
      refundedAt: true,
      disputeId: true,
      disputeStatus: true,
      disputedAt: true,
      disputeClosedAt: true,
      disputeOutcome: true,
      claimToken: true,
      createdAt: true,
      shop: { select: { ownerId: true } },
    },
  });

  if (!order) return fail("Unknown order", 404);
  const role = await shopRole(order.shopId, user.id);
  if (!role) return fail("Unknown order", 404);
  if (!roleCan(role, "orders")) return fail(ROLE_DENIED, 403);

  const parts = splitParts(order);
  const state = deliveryState(order.claimToken);
  const addresses = parts ? parts.map((part) => part.server).filter(Boolean) : order.serverIp ? [order.serverIp] : [];
  const modes = addresses.length
    ? await prisma.category.findMany({ where: { shopId: order.shopId, internalIp: { in: addresses } }, select: { name: true, internalIp: true } })
    : [];
  const modeName = (address) => modes.find((mode) => mode.internalIp === address)?.name ?? null;
  const serverMode = !parts && order.serverIp ? modeName(order.serverIp) : null;

  return ok({
    order: {
      id: order.id,
      shop_id: order.shopId,
      product: order.productName,
      actions: order.actions,
      items: Array.isArray(order.items) ? order.items : [],
      nickname: order.nickname,
      // The buyer's email is personal data, so only the owner and managers see it.
      customer: seesBuyerEmail(role) ? order.customerEmail : null,
      server_ip: order.serverIp,
      server_mode: serverMode,
      price: Number(order.price),
      currency: order.currency,
      delivered: order.delivered ? "1" : "0",
      delivered_at: order.deliveredAt ? Math.floor(order.deliveredAt.getTime() / 1000) : null,
      refunded_at: order.refundedAt ? Math.floor(order.refundedAt.getTime() / 1000) : null,
      dispute: disputeState(order),
      dispute_status: order.disputeStatus,
      disputed_at: order.disputedAt ? Math.floor(order.disputedAt.getTime() / 1000) : null,
      dispute_closed_at: order.disputeClosedAt ? Math.floor(order.disputeClosedAt.getTime() / 1000) : null,
      held: heldByDispute(order),
      date: Math.floor(order.createdAt.getTime() / 1000),
      owned: order.shop.ownerId === user.id,
      role,
      can_refund: roleCan(role, "refunds"),
      parts: parts
        ? parts.map((part) => ({
            server_ip: part.server || null,
            server_mode: part.server ? modeName(part.server) : null,
            commands: part.actions.length,
            delivered: order.delivered || Boolean(state.parts[part.index]),
          }))
        : null,
      unroutable: unroutable(order),
      manual: state.manual
        ? { at: Math.floor(new Date(state.manual.at).getTime() / 1000) || null, by_you: state.manual.by === user.id }
        : null,
    },
  });
}
