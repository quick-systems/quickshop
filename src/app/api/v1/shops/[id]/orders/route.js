import { prisma } from "@/lib/prisma";
import { API_ORDER_FIELDS, apiBadRequest, apiNotFound, apiOrder, apiShop, authApiRequest, parseSince } from "@/lib/api-keys";
import { decodeOrderCursor, encodeOrderCursor, olderThan, orderPageLimit } from "@/lib/order-cursor";

export const dynamic = "force-dynamic";

// GET /api/v1/shops/{id}/orders?limit=&cursor=&since=: newest first. limit is 1 to 200 (default 100); pass
// next_cursor back as cursor for the next page; since (ISO 8601 or unix seconds) keeps orders created at or after
// it. Buyer emails are never included.
export async function GET(request, { params }) {
  const { auth, error } = await authApiRequest(request);
  if (error) return error;

  const { id } = await params;
  const shop = await apiShop(auth, id);
  if (!shop) return apiNotFound();

  const query = request.nextUrl.searchParams;
  const limit = orderPageLimit(query.get("limit"));
  const rawCursor = query.get("cursor");
  const cursor = rawCursor ? decodeOrderCursor(rawCursor) : null;
  if (rawCursor && !cursor) return apiBadRequest("Invalid cursor");
  const since = parseSince(query.get("since"));
  if (since === null) return apiBadRequest("since must be an ISO 8601 date or unix seconds");

  const rows = await prisma.order.findMany({
    where: {
      shopId: shop.id,
      ...(since ? { createdAt: { gte: since } } : {}),
      ...(cursor ? { AND: [olderThan(cursor)] } : {}),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    select: API_ORDER_FIELDS,
  });

  const orders = rows.slice(0, limit);
  return Response.json({
    data: orders.map(apiOrder),
    next_cursor: rows.length > limit ? encodeOrderCursor(orders[orders.length - 1]) : null,
  });
}
