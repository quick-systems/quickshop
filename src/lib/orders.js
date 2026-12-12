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
