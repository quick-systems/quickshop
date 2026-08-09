import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { shopScopedWhere } from "@/lib/shop-access";

/** Replaces orders/get.php. */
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
      createdAt: true,
    },
  });

  if (!order) return fail("Unknown order", 404);

  // Resolve the routed server address back to its mode name, if one matches.
  let serverMode = null;
  if (order.serverIp) {
    const cat = await prisma.category.findFirst({
      where: { shopId: order.shopId, internalIp: order.serverIp },
      select: { name: true },
    });
    serverMode = cat?.name ?? null;
  }

  return ok({
    order: {
      id: order.id,
      shop_id: order.shopId,
      product: order.productName,
      actions: order.actions,
      items: Array.isArray(order.items) ? order.items : [],
      nickname: order.nickname,
      customer: order.customerEmail,
      server_ip: order.serverIp,
      server_mode: serverMode,
      price: Number(order.price),
      currency: order.currency,
      delivered: order.delivered ? "1" : "0",
      delivered_at: order.deliveredAt ? Math.floor(order.deliveredAt.getTime() / 1000) : null,
      refunded_at: order.refundedAt ? Math.floor(order.refundedAt.getTime() / 1000) : null,
      date: Math.floor(order.createdAt.getTime() / 1000),
    },
  });
}
