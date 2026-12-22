// The delivery history of an order (order_events): sent to a server, delivered, failed, requeued, marked by hand.
// Everything here is best effort: a history row that cannot be written never stops or fails a delivery, so every
// function catches its own errors. "created" is the order's createdAt and refunds and disputes are read from the
// order itself, so they are never written here.
import { prisma } from "@/lib/prisma";

export const EVENT_TYPES = Object.freeze(["sent", "delivered", "failed", "requeued", "manual"]);

// A plugin that waits for an offline buyer sees the same order on every poll, so "sent" is noted at most once in
// this window and the attempt counter does not climb with every poll.
export const SENT_EVERY_MS = 10 * 60 * 1000;

export const MAX_DETAIL = 500;
const MAX_SERVER = 100;

/** A plugin's error text as stored: one line of printable text, at most MAX_DETAIL characters, or null. */
export function cleanDetail(value) {
  if (value == null) return null;
  const text = String(value)
    .replace(/[\u0000-\u001f\u007f-\u009f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text ? text.slice(0, MAX_DETAIL) : null;
}

const cleanServer = (value) => (typeof value === "string" && value.trim() ? value.trim().slice(0, MAX_SERVER) : null);

/** Writes one event; resolves false instead of throwing when it cannot. */
export async function recordOrderEvent({ orderId, shopId, type, server = null, detail = null }, db = prisma) {
  try {
    if (!orderId || !shopId || !EVENT_TYPES.includes(type)) return false;
    await db.orderEvent.create({ data: { orderId, shopId, type, server: cleanServer(server), detail: cleanDetail(detail) } });
    return true;
  } catch {
    return false;
  }
}

/** Whether an order row (with lastAttemptAt) is due for another "sent" note. */
export function dueForSent(row, now = new Date()) {
  if (!row?.lastAttemptAt) return true;
  const last = new Date(row.lastAttemptAt).getTime();
  return !Number.isFinite(last) || now.getTime() - last >= SENT_EVERY_MS;
}

/**
 * Notes that a server received these orders in an undelivered page: bumps deliveryAttempts and lastAttemptAt and
 * writes a "sent" event, for each order not noted in the last SENT_EVERY_MS. The condition is repeated in SQL, so
 * two servers polling at once note an order once. Resolves the number of orders noted, 0 on any failure.
 */
export async function markSent(shopId, rows, server = null, { db = prisma, now = new Date() } = {}) {
  try {
    const due = [...new Set((rows ?? []).filter((row) => row?.id && dueForSent(row, now)).map((row) => row.id))];
    if (!shopId || !due.length) return 0;
    const cutoff = new Date(now.getTime() - SENT_EVERY_MS);
    const noted = await db.$queryRaw`
      UPDATE "quicksystems"."orders"
      SET "deliveryAttempts" = "deliveryAttempts" + 1, "lastAttemptAt" = ${now}::timestamp(3)
      WHERE "id" = ANY(${due}::text[]) AND "shopId" = ${shopId}::text AND "delivered" = false AND "refundedAt" IS NULL
        AND ("lastAttemptAt" IS NULL OR "lastAttemptAt" < ${cutoff}::timestamp(3))
      RETURNING "id", "deliveryAttempts"`;
    if (!noted?.length) return 0;
    const where = cleanServer(server);
    await db.orderEvent.createMany({
      data: noted.map((row) => ({ orderId: row.id, shopId, type: "sent", server: where, detail: String(Number(row.deliveryAttempts) || 1) })),
    });
    return noted.length;
  } catch {
    return 0;
  }
}
