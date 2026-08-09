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
    // Shops someone else owns and invited this account onto. Counted apart from
    // `shops`, which is measured against the plan's limit - a shared shop costs
    // its owner a slot, not the member. Allowed to fail so the dashboard still
    // loads against a database whose migrations have not been applied yet.
    prisma.shopMember.count({ where: { userId: user.id } }).catch(() => 0),
    // Refunded orders are excluded: that money went back to the buyer, so it is
    // neither earned nor a sale that stood.
    prisma.order.aggregate({
      where: keptOrdersForOwner(user.id),
      _count: true,
      _sum: { price: true },
    }),
    // Reported alongside rather than dropped silently, so the totals still
    // reconcile against the seller's own order list.
    prisma.order.aggregate({
      where: { shop: { ownerId: user.id }, refundedAt: { not: null } },
      _count: true,
      _sum: { price: true },
    }),
    // Two windows in one pass: the last 30 days, and the 30 before them to
    // compare against. Grouped by currency as well as by day, because a seller
    // with a PLN shop and a EUR shop has two totals, not one bigger number.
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

  // Earnings are derived from real orders now - the old user.balance column was
  // a leftover from before Stripe paid sellers directly.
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

/**
 * Folds the raw day/currency rows into the shape the dashboard draws.
 *
 * The chart can only carry one currency honestly, so the busiest one leads and
 * the rest are reported next to it rather than being quietly added on top. A
 * seller with one currency - almost all of them - never sees the difference.
 */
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
    // Null rather than 0% or Infinity when there is nothing to compare against:
    // "up 100%" from a standing start says less than showing no trend at all.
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
