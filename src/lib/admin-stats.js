import { prisma } from "@/lib/prisma";
import { fromMinorUnits } from "@/lib/currencies";
import { PRO_PRICE_MONTHLY } from "@/lib/config";

/**
 * Everything the admin panel reports, in one place.
 *
 * Two things are worth knowing before reading any number here.
 *
 * **Fees are stored in minor units.** `Order.applicationFeeAmount` is whatever
 * Stripe put on the charge, which is cents for most currencies and whole yen
 * for JPY. Dividing the column by 100 would understate every yen order by 100x,
 * so it goes through fromMinorUnits() with the order's own currency.
 *
 * **Nothing here converts between currencies.** A platform that took 100 PLN
 * and 100 USD has not earned "200" of anything, and inventing a rate would put
 * a made-up number on the page you use to decide things. Totals are therefore
 * reported per currency, and the only figure summed platform-wide is the
 * subscription line, which is billed in USD by definition.
 *
 * Refunded orders are excluded from every revenue figure. The money went back
 * to the buyer, so counting it would overstate both the seller's takings and
 * our own fee income. They are reported on their own instead.
 */

const DAY = 24 * 60 * 60 * 1000;
const since = (days) => new Date(Date.now() - days * DAY);

/**
 * Everything returned from here crosses into a Client Component, which only
 * accepts plain values. Prisma hands back `Decimal` for money columns and this
 * file builds `Map`s while aggregating; neither survives the boundary, and both
 * fail at render rather than at build. Rows are flattened once, on the way out,
 * so no caller has to remember.
 */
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

const plainUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  accountType: user.accountType,
  createdAt: user.createdAt.toISOString(),
});

/** Sums fee and gross per currency over a set of order rows. */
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

/**
 * The whole report.
 *
 * Orders are pulled once and aggregated in memory rather than issued as a dozen
 * grouped queries. At quickshop's scale that is the cheaper option by a wide
 * margin, and it keeps every window computed from exactly the same rows, so the
 * numbers on the page cannot disagree with each other. Revisit it if the table
 * passes a few hundred thousand rows.
 */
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
            owner: { select: { id: true, name: true, email: true, accountType: true } },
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
        accountType: true,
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
      select: { id: true, name: true, email: true, accountType: true, createdAt: true },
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

  // Per-seller totals, so the top of the list is who actually matters.
  const bySeller = new Map();
  for (const order of live) {
    const owner = order.shop?.owner;
    const key = owner?.id ?? "unknown";
    const entry = bySeller.get(key) ?? {
      id: key,
      name: owner?.name ?? null,
      email: owner?.email ?? "unknown",
      accountType: owner?.accountType ?? "BASIC",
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

  // byCurrency is a Map used only while aggregating, so it is turned into an
  // array here and deliberately not spread into the result.
  const sellers = [...bySeller.values()]
    .map(({ byCurrency, ...seller }) => ({
      ...seller,
      gross: [...byCurrency.entries()].map(([currency, amount]) => ({ currency, amount })),
    }))
    .sort((a, b) => b.count - a.count);

  const proUsers = users.filter((u) => u.accountType === "PRO");
  const connected = users.filter((u) => u.stripeAccountId);

  return {
    generatedAt: new Date().toISOString(),

    /** Platform fee income, per currency, over four windows. */
    fees: {
      allTime: totalByCurrency(live),
      last30: window(30),
      last7: window(7),
      today: window(1),
    },

    /**
     * Subscriptions. Counted from users actually on the Pro plan rather than
     * read back from Stripe, so this is what the app believes it is charging.
     * A mismatch against the Stripe dashboard means a webhook was missed, which
     * is exactly the kind of thing this page exists to surface.
     */
    subscriptions: {
      proCount: proUsers.length,
      /** Monthly recurring revenue, USD, since Pro is priced in USD. */
      mrr: proUsers.length * PRO_PRICE_MONTHLY,
      pricePerMonth: PRO_PRICE_MONTHLY,
      /** Pro accounts with no Stripe subscription id: comped, or a lost webhook. */
      withoutSubscriptionId: proUsers.filter((u) => !u.stripeSubscriptionId).length,
    },

    orders: {
      total: orders.length,
      live: live.length,
      refunded: refunded.length,
      refundedValue: totalByCurrency(refunded),
      /**
       * Paid for but not handed out. Delivery is the plugin's job, so a number
       * here that will not go down means a game server is offline or its
       * credential stopped working.
       */
      undelivered: live.filter((o) => !o.delivered).length,
      recent: orders.slice(0, 15).map(plainOrder),
    },

    sellers: sellers.slice(0, 20),

    users: {
      total: users.length,
      pro: proUsers.length,
      basic: users.length - proUsers.length,
      stripeConnected: connected.length,
      /** Signed up but never connected Stripe, so they cannot sell anything. */
      neverConnected: users.length - connected.length,
      withFeeOverride: users.filter((u) => u.feePercentOverride != null).length,
      new30: users.filter((u) => u.createdAt >= since(30)).length,
      new7: users.filter((u) => u.createdAt >= since(7)).length,
      recent: recentUsers.map(plainUser),
    },

    inventory: {
      shops,
      /** Opened but never finished setup, so they cannot take a payment yet. */
      unfinishedShops,
      products,
      categories,
      promoCodes,
      vouchers,
      redeemedVouchers,
      credentials,
    },

    /**
     * Legacy manual payouts. Stripe pays sellers directly under Connect, so a
     * non-zero pending figure is money owed from before that move, not a queue
     * that drains on its own.
     */
    withdrawals: {
      pendingCount: pendingWithdrawals._count ?? 0,
      pendingAmount: Number(pendingWithdrawals._sum.amount ?? 0),
    },
  };
}
