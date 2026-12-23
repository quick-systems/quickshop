// Stock held by open checkouts. A paid checkout used to take its units only when Stripe confirmed it, so two buyers
// could pay for the last unit at the same time. Now checkout takes the units when it opens the Stripe page and
// records them as a hold; the paid webhook keeps them (drops the hold), and an expired or failed checkout gives
// them back. A hold is keyed on its own id, signed into the checkout's metadata as stock_hold, so it exists before
// Stripe answers and a checkout Stripe refused can return its units at once.
//
// The holds live in quicksystems.stock_holds, written with raw SQL. Until that table exists (the migration ships
// separately) checkout keeps the old behaviour: nothing is held and the webhook takes stock when payment lands.
import { randomBytes } from "node:crypto";

import { prisma } from "@/lib/prisma";
import { stockLeft } from "@/lib/product-config";
import { takeStock } from "@/lib/order-lines";

// A Stripe checkout lives 31 minutes; a hold older than that with no paid order is checked against Stripe.
export const STOCK_HOLD_MS = 31 * 60 * 1000;
const SWEEP_BATCH = 20;
const RECHECK_MS = 60 * 1000;

let ready = null;
let checkedAt = 0;

/** Whether the stock_holds table exists. Cached once found; a missing table is looked for again after a minute. */
export async function stockHoldsReady(db = prisma, now = Date.now()) {
  if (ready) return true;
  if (ready === false && now - checkedAt < RECHECK_MS) return false;
  try {
    const rows = await db.$queryRaw`SELECT to_regclass('quicksystems.stock_holds')::text AS "table"`;
    ready = Boolean(rows?.[0]?.table);
  } catch {
    ready = false;
  }
  checkedAt = now;
  return ready;
}

export const newHoldId = () => `hold_${randomBytes(12).toString("hex")}`;

class Short extends Error {
  constructor(id) {
    super(id);
    this.productId = id;
  }
}

/**
 * Takes the units a checkout needs from every product with a stock limit, all or nothing, and records them under
 * holdId. Returns { held: [[productId, quantity]] } or { short: productId } when a product has too few left.
 */
export async function holdStock(holdId, shopId, demand, byId, db = prisma) {
  const limited = [...demand].filter(([id, quantity]) => quantity > 0 && stockLeft(byId.get(id)) != null);
  if (!limited.length) return { held: [] };
  try {
    await db.$transaction(async (tx) => {
      const short = await takeStock(tx, new Map(limited), byId, { strict: true });
      if (short.length) throw new Short(short[0]);
      for (const [productId, quantity] of limited) {
        await tx.$executeRaw`
          INSERT INTO "quicksystems"."stock_holds" ("holdId", "shopId", "productId", "quantity")
          VALUES (${holdId}, ${shopId}, ${productId}, ${quantity}::int)`;
      }
    });
  } catch (error) {
    if (error instanceof Short) return { short: error.productId };
    throw error;
  }
  return { held: limited };
}

/** Notes the Stripe checkout a hold belongs to, so a stale hold can be checked against Stripe. Never throws. */
export async function attachHoldSession(holdId, sessionId, db = prisma) {
  try {
    await db.$executeRaw`UPDATE "quicksystems"."stock_holds" SET "sessionId" = ${sessionId} WHERE "holdId" = ${holdId}`;
  } catch (error) {
    console.error("stock hold session record failed:", error);
  }
}

/** A paid checkout keeps its units: the hold is dropped. Runs in the order's transaction. True when one was held. */
export async function consumeStockHold(holdId, shopId, db = prisma) {
  const rows = await db.$queryRaw`DELETE FROM "quicksystems"."stock_holds" WHERE "holdId" = ${holdId} AND "shopId" = ${shopId} RETURNING "productId"`;
  return rows.length > 0;
}

/**
 * Gives a hold's units back. The delete returns only the rows this call removed, so a webhook delivered twice, or a
 * sweep racing it, returns the units once. A product whose limit was removed meanwhile stays unlimited.
 */
export async function releaseStockHold(holdId, shopId, db = prisma) {
  return db.$transaction(async (tx) => {
    const rows = await tx.$queryRaw`DELETE FROM "quicksystems"."stock_holds" WHERE "holdId" = ${holdId} AND "shopId" = ${shopId} RETURNING "productId", "quantity"`;
    for (const row of rows) {
      await tx.product.updateMany({ where: { id: row.productId, stock: { not: null } }, data: { stock: { increment: Number(row.quantity) } } });
    }
    return rows.length;
  });
}

/**
 * Returns the units of this store's holds that outlived their checkout: Stripe says the checkout expired, or it was
 * never opened (no session after the hold window). A checkout Stripe completed is left alone: a delayed payment
 * method can still confirm it, and its own webhook settles the hold. sessionStatus(sessionId) asks Stripe.
 */
export async function sweepStockHolds(shopId, sessionStatus, { db = prisma, now = Date.now() } = {}) {
  const cutoff = new Date(now - STOCK_HOLD_MS);
  const stale = await db.$queryRaw`
    SELECT "holdId", max("sessionId") AS "sessionId"
    FROM "quicksystems"."stock_holds"
    WHERE "shopId" = ${shopId} AND "createdAt" < ${cutoff}::timestamp(3)
    GROUP BY "holdId"
    ORDER BY min("createdAt")
    LIMIT ${SWEEP_BATCH}`;
  let released = 0;
  for (const { holdId, sessionId } of stale) {
    let status = null;
    if (sessionId) {
      try {
        status = await sessionStatus(sessionId);
      } catch (error) {
        console.error("stock hold check failed:", error);
        continue;
      }
    }
    if (sessionId && status !== "expired") continue;
    if (await releaseStockHold(holdId, shopId, db)) released += 1;
  }
  return released;
}
