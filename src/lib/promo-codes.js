import { prisma } from "@/lib/prisma";

export const PROMO_HOLD_SECONDS = 31 * 60;
const STALE_RESERVATION_MS = PROMO_HOLD_SECONDS * 1000;
const SWEEP_BATCH = 5;

export const DELAYED_PAYMENT_METHODS = [
  "acss_debit",
  "au_becs_debit",
  "bacs_debit",
  "boleto",
  "customer_balance",
  "konbini",
  "multibanco",
  "nz_bank_account",
  "oxxo",
  "payto",
  "sepa_debit",
  "sofort",
  "us_bank_account",
];

export function holdsPerBuyer(usageLimit) {
  return Math.min(2, Math.max(1, Math.floor(Number(usageLimit) / 10)));
}

export async function reservePromoUse(codeId, db = prisma) {
  const { count } = await db.promoCode.updateMany({
    where: {
      id: codeId,
      AND: [
        { OR: [{ usageLimit: null }, { usedCount: { lt: prisma.promoCode.fields.usageLimit } }] },
        { OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
      ],
    },
    data: { usedCount: { increment: 1 } },
  });
  return count > 0;
}

export async function releasePromoUse(codeId, db = prisma) {
  await db.promoCode.updateMany({
    where: { id: codeId, usedCount: { gt: 0 } },
    data: { usedCount: { decrement: 1 } },
  });
}

export async function holdPromoReservation(sessionId, codeId) {
  await prisma.promoCodeReservation.create({ data: { sessionId, codeId } });
}

export async function releasePromoReservation(sessionId) {
  return prisma.$transaction(async (tx) => {
    const held = await tx.promoCodeReservation.findUnique({ where: { sessionId }, select: { codeId: true } });
    if (!held) return false;
    const { count } = await tx.promoCodeReservation.deleteMany({ where: { sessionId } });
    if (!count) return false;
    await releasePromoUse(held.codeId, tx);
    return true;
  });
}

export async function consumePromoReservation(sessionId, db = prisma) {
  const { count } = await db.promoCodeReservation.deleteMany({ where: { sessionId } });
  return count > 0;
}

export async function sweepPromoReservations(codeId, sessionStatus) {
  const stale = await prisma.promoCodeReservation.findMany({
    where: { codeId, createdAt: { lt: new Date(Date.now() - STALE_RESERVATION_MS) } },
    orderBy: { createdAt: "asc" },
    take: SWEEP_BATCH,
    select: { sessionId: true },
  });

  let released = 0;
  for (const { sessionId } of stale) {
    let status;
    try {
      status = await sessionStatus(sessionId);
    } catch (error) {
      console.error("promo code reservation check failed:", error);
      continue;
    }
    if (status === "expired" && (await releasePromoReservation(sessionId))) released++;
  }
  return released;
}

export const PROMO_CODE_SELECT = Object.freeze({
  id: true,
  code: true,
  discountPercent: true,
  usageLimit: true,
  usedCount: true,
  expiresAt: true,
  rules: true,
  createdAt: true,
});

/** The dashboard's view of a code row, with usage from codeUsage() when there is any. */
export function promoCodeView(code, usage = null) {
  return {
    id: code.id,
    value: code.code,
    discount: code.discountPercent,
    usage_limit: code.usageLimit,
    used_count: code.usedCount,
    expires_at: code.expiresAt,
    rules: code.rules ?? null,
    orders: usage?.orders ?? 0,
    revenue: usage?.revenue ?? 0,
    discounted: usage?.discounted ?? 0,
  };
}

/** Paid orders, revenue and discount given per code, from orders.promoCodeId, refunds left out. One query. */
export async function codeUsage(shopId, codeIds, db = prisma) {
  if (!codeIds.length) return new Map();
  const rows = await db.order.groupBy({
    by: ["promoCodeId"],
    where: { shopId, promoCodeId: { in: codeIds }, refundedAt: null },
    _count: { _all: true },
    _sum: { price: true, discountAmount: true },
  });
  return new Map(
    rows.map((row) => [
      row.promoCodeId,
      { orders: row._count?._all ?? 0, revenue: Number(row._sum?.price ?? 0), discounted: Number(row._sum?.discountAmount ?? 0) },
    ])
  );
}

/**
 * Whether the products and categories a code's rules name belong to the store. Ids already stored are let through
 * even when their product is gone since, so a code can still be saved after a product is deleted.
 */
export async function ruleIdsBelong(shopId, rules, stored = null, db = prisma) {
  const fresh = (list, old) => (Array.isArray(list) ? list.filter((id) => !(Array.isArray(old) && old.includes(id))) : []);
  const products = fresh(rules?.productIds, stored?.productIds);
  const categories = fresh(rules?.categoryIds, stored?.categoryIds);
  const [productCount, categoryCount] = await Promise.all([
    products.length ? db.product.count({ where: { shopId, id: { in: products } } }) : 0,
    categories.length ? db.category.count({ where: { shopId, id: { in: categories } } }) : 0,
  ]);
  return productCount === products.length && categoryCount === categories.length;
}
