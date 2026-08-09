import { prisma } from "@/lib/prisma";
import { requireUser, ok } from "@/lib/api";
import { keptOrdersForOwner } from "@/lib/orders";

/** How much recent history the dashboard summarises. */
const WINDOW_DAYS = 30;

/** Replaces users/stats.php. Identity comes from the session, not a query param. */
export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;

  const [shops, sharedShops, orderAgg, refundAgg, recentRows] = await Promise.all([
    prisma.shop.count({ where: { ownerId: user.id } }),
    prisma.shopMember.count({ where: { userId: user.id } }).catch(() => 0),
    prisma.order.aggregate({
      where: keptOrdersForOwner(user.id),
      _count: true,
      _sum: { price: true },
    }),
    prisma.order.aggregate({
      where: { shop: { ownerId: user.id }, refundedAt: { not: null } },
      _count: true,
      _sum: { price: true },
    }),
    prisma.$queryRaw`
      SELECT to_char(date_trunc('day', o."createdAt"), 'YYYY-MM-DD') AS day,
             o."currency"::text AS currency,
             SUM(o."price")::float8 AS total,
             COUNT(*)::int AS count
      FROM "quicksystems"."orders" o
      JOIN "quicksystems"."shops" s ON s."id" = o."shopId"
      WHERE s."ownerId" = ${user.id}
        AND o."refundedAt" IS NULL
        AND o."createdAt" >= now() - ${`${WINDOW_DAYS * 2} days`}::interval
      GROUP BY 1, 2`.catch(() => []),
  ]);

  return ok({
    account_type: user.accountType === "PRO" ? "premium" : "basic",
    user_id: user.id,
    stats: {
      shops,
      shared_shops: sharedShops,
      products_sold: orderAgg._count,
      orders: orderAgg._count,
      earned: Number(orderAgg._sum.price ?? 0),
      refunded_orders: refundAgg._count,
      refunded: Number(refundAgg._sum.price ?? 0),
    },
    last30: summarise(recentRows),
  });
}

function summarise(rows) {
  const dayKeys = lastDays(WINDOW_DAYS);
  const cutoff = dayKeys[0];

  const byCurrency = new Map();
  for (const row of rows) {
    const currency = row.currency;
    const total = Number(row.total) || 0;
    const count = Number(row.count) || 0;
    const recent = row.day >= cutoff;

    const entry =
      byCurrency.get(currency) ??
      { currency, revenue: 0, orders: 0, previousRevenue: 0, previousOrders: 0, days: new Map() };

    if (recent) {
      entry.revenue += total;
      entry.orders += count;
      entry.days.set(row.day, { total, count });
    } else {
      entry.previousRevenue += total;
      entry.previousOrders += count;
    }
    byCurrency.set(currency, entry);
  }

  const currencies = [...byCurrency.values()].sort((a, b) => b.revenue - a.revenue);
  const primary = currencies[0];

  if (!primary) {
    return {
      days: WINDOW_DAYS,
      currency: null,
      series: dayKeys.map((day) => ({ day, total: 0, count: 0 })),
      revenue: 0,
      orders: 0,
      revenueChange: null,
      ordersChange: null,
      bestDay: null,
      otherCurrencies: [],
    };
  }

  // One bucket per day, so the chart has a continuous axis even on quiet weeks.
  const series = dayKeys.map((day) => {
    const hit = primary.days.get(day);
    return { day, total: hit?.total ?? 0, count: hit?.count ?? 0 };
  });

  const best = series.reduce((a, b) => (b.total > a.total ? b : a), series[0]);

  return {
    days: WINDOW_DAYS,
    currency: primary.currency,
    series,
    revenue: primary.revenue,
    orders: primary.orders,
    previousRevenue: primary.previousRevenue,
    previousOrders: primary.previousOrders,
    revenueChange: percentChange(primary.previousRevenue, primary.revenue),
    ordersChange: percentChange(primary.previousOrders, primary.orders),
    bestDay: best && best.total > 0 ? best : null,
    otherCurrencies: currencies.slice(1).map(({ currency, revenue, orders }) => ({
      currency,
      revenue,
      orders,
    })),
  };
}

/** UTC day keys, oldest first, ending today. */
function lastDays(count) {
  const days = [];
  const today = new Date();
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

function percentChange(before, after) {
  if (!before) return null;
  return Math.round(((after - before) / before) * 100);
}
