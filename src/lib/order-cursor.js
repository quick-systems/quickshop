// Paging through a shop's orders, newest first. A cursor names the last order
// of a page (its creation time and ID), so new orders arriving in between never
// shift or repeat what the next page returns.

const CURSOR_ID = /^[A-Za-z0-9_-]{1,64}$/;

export const ORDER_PAGE_DEFAULT = 100;
export const ORDER_PAGE_MAX = 200;

export function orderPageLimit(raw) {
  const value = Number(raw);
  if (raw == null || raw === "" || !Number.isFinite(value)) return ORDER_PAGE_DEFAULT;
  return Math.min(ORDER_PAGE_MAX, Math.max(1, Math.floor(value)));
}

export function encodeOrderCursor(order) {
  return Buffer.from(`${order.createdAt.getTime()}.${order.id}`).toString("base64url");
}

/** The cursor as { createdAt, id }, or null when it is not one this API made. */
export function decodeOrderCursor(value) {
  if (typeof value !== "string" || !value || value.length > 200) return null;
  const raw = Buffer.from(value, "base64url").toString("utf8");
  const dot = raw.indexOf(".");
  if (dot < 1) return null;
  const ms = raw.slice(0, dot);
  const id = raw.slice(dot + 1);
  if (!/^\d{1,15}$/.test(ms) || !CURSOR_ID.test(id)) return null;
  return { createdAt: new Date(Number(ms)), id };
}

/** Prisma `where` for the orders after the cursor in newest first order. */
export function olderThan(cursor) {
  return {
    OR: [
      { createdAt: { lt: cursor.createdAt } },
      { createdAt: cursor.createdAt, id: { lt: cursor.id } },
    ],
  };
}
