import { prisma } from "@/lib/prisma";
import { requireUser, ok } from "@/lib/api";
import { keptOrdersForOwner } from "@/lib/orders";
import { analyticsDaysFor, feePercentForUser, grantJson, isPaidPlan, planStatus, shopLimitFor } from "@/lib/plans";

const WINDOW_DAYS = 30;

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;

  // Like the shop sales chart: the period before is only read when it fits in the plan's chart history.
  const comparable = WINDOW_DAYS * 2 <= analyticsDaysFor(user);
  const span = comparable ? WINDOW_DAYS * 2 : WINDOW_DAYS;

  const [shops, sharedShops, orderAgg, refundAgg, recentRows, earnedRows] = await Promise.all([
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
        AND o."createdAt" >= now() - ${`${span} days`}::interval
      GROUP BY 1, 2`.catch(() => []),
    prisma.order
      .groupBy({ by: ["currency"], where: keptOrdersForOwner(user.id), _sum: { price: true } })
      .catch(() => []),
  ]);

  const { plan, subscribed, grant, granted } = planStatus(user);
  return ok({
    account_type: isPaidPlan(plan) ? "premium" : "basic",
    plan,
    subscription_plan: subscribed,
    grant: grantJson(grant),
    granted,
    shop_limit: shopLimitFor(user),
    analytics_days: analyticsDaysFor(user),
    fee_percent: feePercentForUser(user),
    user_id: user.id,
    stats: {
      shops,
      shared_shops: sharedShops,
      products_sold: orderAgg._count,
      orders: orderAgg._count,
      earned: Number(orderAgg._sum.price ?? 0),
      earned_by_currency: earnedByCurrency(earnedRows),
      refunded_orders: refundAgg._count,
      refunded: Number(refundAgg._sum.price ?? 0),
    },
    last30: summarise(recentRows, comparable),
  });
}

function earnedByCurrency(rows) {
  return (Array.isArray(rows) ? rows : [])
    .map((row) => ({ currency: String(row.currency), amount: Math.round(Number(row._sum?.price ?? 0) * 100) / 100 }))
    .filter((row) => row.amount > 0)
    .sort((a, b) => b.amount - a.amount || a.currency.localeCompare(b.currency));
}

function summarise(rows, comparable) {
  const dayKeys = lastDays(WINDOW_DAYS);
  const cutoff = dayKeys[0];

  const byCurrency = new Map();
  for (const row of rows) {
    const currency = row.currency;
    const total = Number(row.total) || 0;
    const count = Number(row.count) || 0;
    const recent = row.day >= cutoff;
    if (!recent && !comparable) continue;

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
    previousRevenue: comparable ? primary.previousRevenue : null,
    previousOrders: comparable ? primary.previousOrders : null,
    revenueChange: comparable ? percentChange(primary.previousRevenue, primary.revenue) : null,
    ordersChange: comparable ? percentChange(primary.previousOrders, primary.orders) : null,
    bestDay: best && best.total > 0 ? best : null,
    otherCurrencies: currencies.slice(1).map(({ currency, revenue, orders }) => ({
      currency,
      revenue,
      orders,
    })),
  };
}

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
