import { msg } from "@/lib/msg";

export const ORDER_STATES = Object.freeze({
  delivered: { label: msg("Delivered"), hint: msg("The plugin gave the items in game.") },
  pending: { label: msg("Waiting"), hint: msg("Paid, waiting for the plugin to deliver.") },
  held: { label: msg("Held"), hint: msg("Held while the payment is disputed.") },
  refunded: { label: msg("Refunded"), hint: msg("Money returned to the buyer, not counted in totals.") },
});

export function orderState(order) {
  if (!order) return "pending";
  if (order.refunded) return "refunded";
  if (order.delivered === "1" || order.delivered === true) return "delivered";
  if (order.held) return "held";
  return "pending";
}

export function summariseOrders(orders) {
  const counts = { all: 0, delivered: 0, pending: 0, held: 0, refunded: 0 };
  const kept = new Map();
  for (const order of Array.isArray(orders) ? orders : []) {
    const state = orderState(order);
    counts.all += 1;
    counts[state] += 1;
    if (state === "refunded") continue;
    const currency = typeof order.currency === "string" && order.currency ? order.currency : "PLN";
    kept.set(currency, Math.round(((kept.get(currency) ?? 0) + (Number(order.price) || 0)) * 100) / 100);
  }
  const revenue = [...kept.entries()].map(([currency, amount]) => ({ currency, amount })).sort((a, b) => b.amount - a.amount);
  return { counts, revenue };
}

export function filterOrders(orders, { state = "all", query = "" } = {}) {
  const needle = String(query ?? "").trim().toLowerCase().slice(0, 80);
  return (Array.isArray(orders) ? orders : []).filter((order) => {
    if (state !== "all" && orderState(order) !== state) return false;
    if (!needle) return true;
    return [order.product, order.nickname, order.id].some((value) => typeof value === "string" && value.toLowerCase().includes(needle));
  });
}
