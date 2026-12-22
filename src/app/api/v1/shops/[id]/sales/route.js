import { prisma } from "@/lib/prisma";
import { apiBadRequest, apiNotFound, apiShop, authApiRequest, salesDays } from "@/lib/api-keys";
import { analyticsDaysFor } from "@/lib/config";
import { shopOwnerPlan } from "@/lib/shop-access";

export const dynamic = "force-dynamic";

// GET /api/v1/shops/{id}/sales?days=: revenue and order count per UTC day for the last days days (today
// included), refunded orders left out. Order times are stored in UTC, so the day boundaries are UTC midnight.
// Only orders in the store's current currency count, so a store that changed currency never mixes two.
export async function GET(request, { params }) {
  const { auth, error } = await authApiRequest(request);
  if (error) return error;

  const { id } = await params;
  const shop = await apiShop(auth, id);
  if (!shop) return apiNotFound();

  const maxDays = analyticsDaysFor(await shopOwnerPlan(shop.id));
  const days = salesDays(request.nextUrl.searchParams.get("days"), maxDays);
  if (days == null) return apiBadRequest(`days must be a whole number from 1 to ${maxDays}`);

  const rows = await prisma.$queryRaw`
    SELECT to_char(date_trunc('day', "createdAt"), 'YYYY-MM-DD') AS day,
           SUM("price")::float8 AS total,
           COUNT(*)::int AS count
    FROM "quicksystems"."orders"
    WHERE "shopId" = ${shop.id} AND "currency"::text = ${shop.currency} AND "refundedAt" IS NULL AND "createdAt" >= date_trunc('day', now() AT TIME ZONE 'UTC') - ${`${days - 1} days`}::interval
    GROUP BY 1`;
  const byDay = new Map(rows.map((row) => [row.day, { total: Number(row.total), count: Number(row.count) }]));

  const series = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(today);
    day.setUTCDate(day.getUTCDate() - i);
    const key = day.toISOString().slice(0, 10);
    const hit = byDay.get(key);
    series.push({ day: key, revenue: hit?.total ?? 0, orders: hit?.count ?? 0 });
  }

  return Response.json({
    data: {
      currency: shop.currency,
      days,
      revenue: Math.round(series.reduce((sum, point) => sum + point.revenue, 0) * 100) / 100,
      orders: series.reduce((sum, point) => sum + point.orders, 0),
      series,
    },
  });
}
