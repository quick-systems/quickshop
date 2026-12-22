import { prisma } from "@/lib/prisma";
import { apiShopWhere, authApiRequest } from "@/lib/api-keys";

export const dynamic = "force-dynamic";

// GET /api/v1/shops: the stores this key can read (all stores of its owner, or the one it is scoped to).
export async function GET(request) {
  const { auth, error } = await authApiRequest(request);
  if (error) return error;

  const shops = await prisma.shop.findMany({
    where: apiShopWhere(auth),
    orderBy: { createdAt: "asc" },
    take: 200,
    select: { id: true, name: true, currency: true, createdAt: true },
  });

  return Response.json({
    data: shops.map((shop) => ({
      id: shop.id,
      name: shop.name,
      currency: shop.currency,
      created_at: Math.floor(shop.createdAt.getTime() / 1000),
    })),
  });
}
