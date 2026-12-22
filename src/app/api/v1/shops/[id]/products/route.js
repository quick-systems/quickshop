import { prisma } from "@/lib/prisma";
import { apiBadRequest, apiNotFound, apiShop, authApiRequest } from "@/lib/api-keys";
import { orderPageLimit } from "@/lib/order-cursor";

export const dynamic = "force-dynamic";

const CURSOR = /^[A-Za-z0-9_-]{1,64}$/;

// GET /api/v1/shops/{id}/products?limit=&cursor=: every product, hidden ones included (hidden says which), in a
// stable id order. limit is 1 to 200 (default 100); pass next_cursor back as cursor for the next page.
export async function GET(request, { params }) {
  const { auth, error } = await authApiRequest(request);
  if (error) return error;

  const { id } = await params;
  const shop = await apiShop(auth, id);
  if (!shop) return apiNotFound();

  const query = request.nextUrl.searchParams;
  const limit = orderPageLimit(query.get("limit"));
  const cursor = query.get("cursor");
  if (cursor && !CURSOR.test(cursor)) return apiBadRequest("Invalid cursor");

  const rows = await prisma.product.findMany({
    where: { shopId: shop.id, ...(cursor ? { id: { gt: cursor } } : {}) },
    orderBy: { id: "asc" },
    take: limit + 1,
    select: {
      id: true,
      name: true,
      description: true,
      icon: true,
      price: true,
      compareAtPrice: true,
      hidden: true,
      stock: true,
      maxPerOrder: true,
      categoryId: true,
      category: { select: { name: true } },
      createdAt: true,
      updatedAt: true,
    },
  });

  const products = rows.slice(0, limit);
  return Response.json({
    data: products.map((product) => ({
      id: product.id,
      name: product.name,
      description: product.description ?? null,
      icon: product.icon ?? null,
      price: Number(product.price),
      compare_at_price: product.compareAtPrice == null ? null : Number(product.compareAtPrice),
      currency: shop.currency,
      hidden: product.hidden,
      stock: product.stock ?? null,
      max_per_order: product.maxPerOrder ?? null,
      category_id: product.categoryId ?? null,
      category: product.category?.name ?? null,
      created_at: Math.floor(product.createdAt.getTime() / 1000),
      updated_at: Math.floor(product.updatedAt.getTime() / 1000),
    })),
    next_cursor: rows.length > limit ? products[products.length - 1].id : null,
  });
}
