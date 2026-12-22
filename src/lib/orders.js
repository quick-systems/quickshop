import { randomBytes } from "node:crypto";

export const NOT_REFUNDED = { refundedAt: null };

export const NOT_HELD = { OR: [{ disputeId: null }, { disputeClosedAt: { not: null } }] };

export function disputeHeld(order) {
  return Boolean(order?.disputeId) && !order.disputeClosedAt;
}

export function disputeState(order) {
  if (!order?.disputeId) return null;
  return order.disputeClosedAt ? order.disputeOutcome || "other" : "open";
}

export function heldByDispute(order) {
  return disputeHeld(order) && !order.delivered && !order.refundedAt;
}

export function keptOrdersForOwner(ownerId) {
  return { shop: { ownerId }, ...NOT_REFUNDED };
}

export function keptOrdersForShop(shopId) {
  return { shopId, ...NOT_REFUNDED };
}

/** An order ID in the same shape the database default makes, known before the row is written. */
export function newOrderId() {
  return `order_${randomBytes(8).toString("hex")}`;
}

// Stripe keeps each metadata value to 500 characters, about 13 cart lines, so a longer cart is spread
// over items, items_2, items_3 and so on. Sessions made before this only have items.
const METADATA_VALUE_LIMIT = 500;
const MAX_CART_KEYS = 20;

const cartKey = (n) => (n === 1 ? "items" : `items_${n}`);

export function cartMetadata(lines) {
  const out = {};
  let chunk = [];
  let n = 1;
  for (const line of lines) {
    if (chunk.length && JSON.stringify([...chunk, line]).length > METADATA_VALUE_LIMIT) {
      out[cartKey(n++)] = JSON.stringify(chunk);
      chunk = [];
    }
    chunk.push(line);
  }
  out[cartKey(n)] = JSON.stringify(chunk);
  return out;
}

export function cartFromMetadata(meta) {
  const lines = [];
  for (let n = 1; n <= MAX_CART_KEYS; n++) {
    const raw = meta?.[cartKey(n)];
    if (typeof raw !== "string") break;
    let part;
    try {
      part = JSON.parse(raw);
    } catch {
      break;
    }
    if (!Array.isArray(part)) break;
    lines.push(...part);
  }
  return lines;
}

const VARIANT_ID = /^v_[a-z0-9]{4,16}$/;

/**
 * The metadata entry for one cart line: product id, quantity, the chosen option (v) when the product has options
 * and what the buyer paid for the whole line in minor units (t). Short keys, because Stripe caps each value.
 */
export function cartMetadataLine({ productId, quantity, variantId = null, paidMinor = null }) {
  return {
    id: productId,
    q: quantity,
    ...(variantId ? { v: variantId } : {}),
    ...(Number.isInteger(paidMinor) && paidMinor >= 0 ? { t: paidMinor } : {}),
  };
}

/**
 * The cart a checkout recorded, as { productId, variantId, quantity, paidMinor } lines. Sessions from before
 * options existed have only id and q: their lines read with no option and no paid amount.
 */
export function cartLines(meta) {
  const lines = [];
  for (const raw of cartFromMetadata(meta)) {
    if (!raw || typeof raw.id !== "string" || !raw.id) continue;
    lines.push({
      productId: raw.id,
      variantId: typeof raw.v === "string" && VARIANT_ID.test(raw.v) ? raw.v : null,
      quantity: Math.max(1, Math.floor(Number(raw.q)) || 1),
      paidMinor: Number.isInteger(raw.t) && raw.t >= 0 ? raw.t : null,
    });
  }
  return lines;
}
