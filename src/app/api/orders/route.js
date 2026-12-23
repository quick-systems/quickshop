import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { ROLE_DENIED, shopCapabilityWhere, shopRole, roleCan } from "@/lib/shop-roles";
import { disputeState, heldByDispute } from "@/lib/orders";
import { decodeOrderCursor, encodeOrderCursor, olderThan, orderPageLimit } from "@/lib/order-cursor";

export async function GET(request) {
  const { user, error } = await requireUser();
  if (error) return error;

  const params = request.nextUrl.searchParams;
  const shopId = params.get("shop_id");
  const limit = orderPageLimit(params.get("limit"));
  const rawCursor = params.get("cursor");
  const cursor = rawCursor ? decodeOrderCursor(rawCursor) : null;
  if (rawCursor && !cursor) return fail("Invalid cursor");

  // A team member whose role does not include orders is told so for that store; without a store filter the
  // list simply leaves such stores out.
  if (shopId) {
    const role = await shopRole(shopId, user.id);
    if (role && !roleCan(role, "orders")) return fail(ROLE_DENIED, 403);
  }

  const rows = await prisma.order.findMany({
    where: { shop: shopCapabilityWhere(user.id, "orders"), ...(shopId ? { shopId } : {}), ...(cursor ? olderThan(cursor) : {}) },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    select: {
      id: true,
      shopId: true,
      productName: true,
      nickname: true,
      price: true,
      currency: true,
      delivered: true,
      deliveryError: true,
      refundedAt: true,
      disputeId: true,
      disputeStatus: true,
      disputedAt: true,
      disputeClosedAt: true,
      disputeOutcome: true,
      createdAt: true,
      shop: { select: { name: true } },
      product: { select: { icon: true } },
    },
  });

  const orders = rows.slice(0, limit);
  const more = rows.length > limit;

  return ok({
    next_cursor: more ? encodeOrderCursor(orders[orders.length - 1]) : null,
    shop_name: orders[0]?.shop.name ?? null,
    orders: orders.map((order) => ({
      id: order.id,
      shop_id: order.shopId,
      shop: order.shop?.name ?? null,
      product: order.productName,
      icon: order.product?.icon ?? null,
      nickname: order.nickname,
      price: Number(order.price),
      currency: order.currency,
      delivered: order.delivered ? "1" : "0",
      refunded: Boolean(order.refundedAt),
      delivery_error: Boolean(order.deliveryError),
      // The plugin's last error, for the list row of an order that is not delivered.
      error: order.deliveryError && !order.delivered && !order.refundedAt ? order.deliveryError : null,
      dispute: disputeState(order),
      held: heldByDispute(order),
      date: Math.floor(order.createdAt.getTime() / 1000),
    })),
  });
}
