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
