import { prisma } from "@/lib/prisma";
import { fromMinorUnits } from "@/lib/currencies";
import { PLAN_FIELDS, planCatalog, planStatus } from "@/lib/plans";

const DAY = 24 * 60 * 60 * 1000;
const since = (days) => new Date(Date.now() - days * DAY);

const plainOrder = (order) => ({
  id: order.id,
  productName: order.productName,
  price: Number(order.price),
  currency: order.currency,
  nickname: order.nickname,
  customerEmail: order.customerEmail,
  refundedAt: order.refundedAt ? order.refundedAt.toISOString() : null,
  delivered: order.delivered,
  createdAt: order.createdAt.toISOString(),
  shop: order.shop ? { id: order.shop.id, name: order.shop.name } : null,
  seller: order.shop?.owner
    ? { id: order.shop.owner.id, name: order.shop.owner.name, email: order.shop.owner.email }
    : null,
});

/** The plan a seller has now, and whether a grant is what gives it. */
const planView = (user) => {
  const status = planStatus(user);
  return { plan: status.plan, granted: status.granted };
};

const plainUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  ...planView(user),
  createdAt: user.createdAt.toISOString(),
});

function totalByCurrency(orders) {
  const byCurrency = new Map();

  for (const order of orders) {
    const entry = byCurrency.get(order.currency) ?? {
      currency: order.currency,
      gross: 0,
      fees: 0,
      count: 0,
    };
    entry.gross += Number(order.price);
    entry.fees += fromMinorUnits(order.applicationFeeAmount ?? 0, order.currency);
    entry.count += 1;
    byCurrency.set(order.currency, entry);
  }

  return [...byCurrency.values()].sort((a, b) => b.fees - a.fees);
}

export async function getAdminStats() {
  const [
    orders,
    users,
    shops,
    products,
    categories,
    promoCodes,
    vouchers,
    redeemedVouchers,
    credentials,
    unfinishedShops,
    pendingWithdrawals,
    recentUsers,
  ] = await Promise.all([
    prisma.order.findMany({
      select: {
        id: true,
        productName: true,
        price: true,
        currency: true,
        applicationFeeAmount: true,
        refundedAt: true,
        delivered: true,
        nickname: true,
        customerEmail: true,
        createdAt: true,
        shop: {
          select: {
            id: true,
            name: true,
            owner: { select: { id: true, name: true, email: true, ...PLAN_FIELDS } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        ...PLAN_FIELDS,
        stripeAccountId: true,
        stripeSubscriptionId: true,
        feePercentOverride: true,
        createdAt: true,
      },
    }),
    prisma.shop.count(),
    prisma.product.count(),
    prisma.category.count(),
    prisma.promoCode.count(),
    prisma.voucher.count(),
    prisma.voucher.count({ where: { redeemedAt: { not: null } } }),
    prisma.credential.count(),
    prisma.shop.count({ where: { onboardingCompleted: false } }),
    prisma.withdrawal.aggregate({
      where: { status: "PENDING" },
      _sum: { amount: true },
      _count: true,
    }),
    prisma.user.findMany({
      select: { id: true, name: true, email: true, ...PLAN_FIELDS, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  const live = orders.filter((o) => !o.refundedAt);
  const refunded = orders.filter((o) => o.refundedAt);

  const window = (days) => {
    const from = since(days);
    return totalByCurrency(live.filter((o) => o.createdAt >= from));
  };

  const bySeller = new Map();
  for (const order of live) {
    const owner = order.shop?.owner;
    const key = owner?.id ?? "unknown";
    const entry = bySeller.get(key) ?? {
      id: key,
      name: owner?.name ?? null,
      email: owner?.email ?? "unknown",
      ...planView(owner),
      count: 0,
      fees: 0,
      byCurrency: new Map(),
    };
    entry.count += 1;
    entry.fees += fromMinorUnits(order.applicationFeeAmount ?? 0, order.currency);
    entry.byCurrency.set(
      order.currency,
      (entry.byCurrency.get(order.currency) ?? 0) + Number(order.price),
    );
    bySeller.set(key, entry);
  }

  const sellers = [...bySeller.values()]
    .map(({ byCurrency, ...seller }) => ({
      ...seller,
      gross: [...byCurrency.entries()].map(([currency, amount]) => ({ currency, amount })),
    }))
    .sort((a, b) => b.count - a.count);

  const catalog = planCatalog();
  // Subscriptions only: a granted plan brings in nothing.
  const proUsers = users.filter((u) => u.accountType === "PRO");
  const networkUsers = users.filter((u) => u.accountType === "NETWORK");
  const paidUsers = [...proUsers, ...networkUsers];
  const connected = users.filter((u) => u.stripeAccountId);

  return {
    generatedAt: new Date().toISOString(),

    fees: {
      allTime: totalByCurrency(live),
      last30: window(30),
      last7: window(7),
      today: window(1),
    },

    subscriptions: {
      proCount: proUsers.length,
      networkCount: networkUsers.length,
      mrrEstimatePln: proUsers.length * catalog.PRO.prices.PLN + networkUsers.length * catalog.NETWORK.prices.PLN,
      pricesPln: { pro: catalog.PRO.prices.PLN, network: catalog.NETWORK.prices.PLN },
      withoutSubscriptionId: paidUsers.filter((u) => !u.stripeSubscriptionId).length,
    },

    orders: {
      total: orders.length,
      live: live.length,
      refunded: refunded.length,
      refundedValue: totalByCurrency(refunded),
      undelivered: live.filter((o) => !o.delivered).length,
      recent: orders.slice(0, 15).map(plainOrder),
    },

    sellers: sellers.slice(0, 20),

    users: {
      total: users.length,
      pro: proUsers.length,
      network: networkUsers.length,
      basic: users.length - paidUsers.length,
      stripeConnected: connected.length,
      neverConnected: users.length - connected.length,
      withFeeOverride: users.filter((u) => u.feePercentOverride != null).length,
      granted: users.filter((u) => planStatus(u).granted).length,
      new30: users.filter((u) => u.createdAt >= since(30)).length,
      new7: users.filter((u) => u.createdAt >= since(7)).length,
      recent: recentUsers.map(plainUser),
    },

    inventory: {
      shops,
      unfinishedShops,
      products,
      categories,
      promoCodes,
      vouchers,
      redeemedVouchers,
      credentials,
    },

    withdrawals: {
      pendingCount: pendingWithdrawals._count ?? 0,
      pendingAmount: Number(pendingWithdrawals._sum.amount ?? 0),
    },
  };
}
