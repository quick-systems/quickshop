import { prisma } from "@/lib/prisma";
import { requireUser, ok } from "@/lib/api";

/** Replaces orders/get_all.php, scoped to the signed-in seller. */
export async function GET(request) {
  const { user, error } = await requireUser();
  if (error) return error;

  const params = request.nextUrl.searchParams;
  const shopId = params.get("shop_id");
  const limit = Math.min(Number(params.get("limit")) || 100, 200);

  const orders = await prisma.order.findMany({
    where: { shop: { ownerId: user.id }, ...(shopId ? { shopId } : {}) },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      shopId: true,
      productName: true,
      nickname: true,
      price: true,
      currency: true,
      delivered: true,
      createdAt: true,
      shop: { select: { name: true } },
    },
  });

  return ok({
    shop_name: orders[0]?.shop.name ?? null,
    orders: orders.map((order) => ({
      id: order.id,
      shop_id: order.shopId,
      product: order.productName,
      nickname: order.nickname,
      price: Number(order.price),
      currency: order.currency,
      delivered: order.delivered ? "1" : "0",
      date: Math.floor(order.createdAt.getTime() / 1000),
    })),
  });
}
