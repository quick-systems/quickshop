// The Network overview: every store the caller owns side by side, with 30-day revenue, orders, deliveries waiting
// or failed, and how many of its game servers answer. Part of the Network plan (networkManagement).
import { prisma } from "@/lib/prisma";
import { requireUser, ok } from "@/lib/api";
import { featureCheck, planDenied } from "@/lib/entitlements";
import { NOT_HELD } from "@/lib/orders";
import { serverHealth } from "@/lib/plugin-status";

export const dynamic = "force-dynamic";

const NETWORK_DAYS = 30;
const MAX_STORES = 200;

const unix = (date) => (date ? Math.floor(new Date(date).getTime() / 1000) : null);
const cents = (value) => Math.round(Number(value || 0) * 100) / 100;

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;

  const denial = featureCheck(user, "networkManagement");
  if (denial) return planDenied(denial);

  const shops = await prisma.shop.findMany({
    where: { ownerId: user.id },
    orderBy: { createdAt: "asc" },
    take: MAX_STORES,
    select: { id: true, name: true, logo: true, currency: true, lastPluginAt: true },
  });
  const ids = shops.map((shop) => shop.id);
  if (!ids.length) return ok({ days: NETWORK_DAYS, stores: [], totals: { revenue: [], orders: 0, pending: 0, failed: 0, online: 0, stale: 0, offline: 0 } });

  const since = new Date(Date.now() - NETWORK_DAYS * 24 * 60 * 60 * 1000);
  const waiting = { shopId: { in: ids }, delivered: false, refundedAt: null, AND: [NOT_HELD] };
  const [sales, pending, failed, servers] = await Promise.all([
    prisma.order.groupBy({
      by: ["shopId", "currency"],
      where: { shopId: { in: ids }, refundedAt: null, createdAt: { gte: since } },
      _sum: { price: true },
      _count: { _all: true },
    }),
    prisma.order.groupBy({ by: ["shopId"], where: { ...waiting, deliveryError: null }, _count: { _all: true } }),
    prisma.order.groupBy({ by: ["shopId"], where: { ...waiting, deliveryError: { not: null } }, _count: { _all: true } }),
    prisma.pluginServer.findMany({ where: { shopId: { in: ids } }, select: { shopId: true, lastSeenAt: true } }),
  ]);

  const countOf = (rows) => new Map(rows.map((row) => [row.shopId, row._count?._all ?? 0]));
  const pendingBy = countOf(pending);
  const failedBy = countOf(failed);
  const totals = { revenue: new Map(), orders: 0, pending: 0, failed: 0, online: 0, stale: 0, offline: 0 };

  const stores = shops.map((shop) => {
    const revenue = new Map();
    let orders = 0;
    for (const row of sales) {
      if (row.shopId !== shop.id) continue;
      revenue.set(row.currency, cents((revenue.get(row.currency) ?? 0) + Number(row._sum?.price ?? 0)));
      totals.revenue.set(row.currency, cents((totals.revenue.get(row.currency) ?? 0) + Number(row._sum?.price ?? 0)));
      orders += row._count?._all ?? 0;
    }
    const health = { online: 0, stale: 0, offline: 0 };
    let lastSeen = shop.lastPluginAt ? new Date(shop.lastPluginAt).getTime() : 0;
    for (const server of servers) {
      if (server.shopId !== shop.id) continue;
      const state = serverHealth(server.lastSeenAt);
      if (state in health) health[state] += 1;
      lastSeen = Math.max(lastSeen, new Date(server.lastSeenAt).getTime() || 0);
    }
    const item = {
      id: shop.id,
      name: shop.name,
      logo: shop.logo ?? null,
      currency: shop.currency,
      revenue: [...revenue.entries()].map(([currency, amount]) => ({ currency, amount })).sort((a, b) => b.amount - a.amount),
      orders,
      pending: pendingBy.get(shop.id) ?? 0,
      failed: failedBy.get(shop.id) ?? 0,
      servers: health,
      last_plugin_at: lastSeen ? unix(new Date(lastSeen)) : null,
    };
    totals.orders += item.orders;
    totals.pending += item.pending;
    totals.failed += item.failed;
    for (const state of Object.keys(health)) totals[state] += health[state];
    return item;
  });

  return ok({
    days: NETWORK_DAYS,
    stores,
    totals: { ...totals, revenue: [...totals.revenue.entries()].map(([currency, amount]) => ({ currency, amount })).sort((a, b) => b.amount - a.amount) },
  });
}
