import { msg } from "@/lib/msg";

export const ORDER_STATES = Object.freeze({
  delivered: { label: msg("Delivered"), hint: msg("The plugin gave the items in game.") },
  pending: { label: msg("Waiting"), hint: msg("Paid, waiting for the plugin to deliver. With deliverToOfflinePlayers: false an order waits until its buyer joins, which is not a failure.") },
  held: { label: msg("Held"), hint: msg("Held while the payment is disputed.") },
  failed: { label: msg("Failed"), hint: msg("The plugin reported an error. Fix the cause, then retry the delivery or mark the order delivered.") },
  refunded: { label: msg("Refunded"), hint: msg("Money returned to the buyer, not counted in totals.") },
});

export function orderState(order) {
  if (!order) return "pending";
  if (order.refunded) return "refunded";
  if (order.delivered === "1" || order.delivered === true) return "delivered";
  if (order.held) return "held";
  // Only an error the plugin reported counts as failed; an order waiting for its buyer to join is still pending.
  if (order.delivery_error) return "failed";
  return "pending";
}

export function summariseOrders(orders) {
  const counts = { all: 0, delivered: 0, pending: 0, failed: 0, held: 0, refunded: 0 };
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

// The status of one order's delivery, for the order page. "sent" is an order a server has received but not
// delivered yet: with deliverToOfflinePlayers: false the plugin waits for the buyer to join, which is not a failure.
export const DELIVERY_STATUS = Object.freeze({
  pending: { label: msg("Waiting for a server"), tone: "warning", hint: msg("Paid. No server has picked the order up yet. It goes out the next time the plugin polls.") },
  sent: { label: msg("Waiting for the player"), tone: "info", hint: msg("A server has the order but has not delivered it yet. With deliverToOfflinePlayers: false the plugin waits until the buyer is online, so this is normal while they are away.") },
  failed: { label: msg("Failed"), tone: "danger", hint: msg("A command failed on the server, so the order is not delivered. It is not run again on its own: fix the cause (a wrong command is fixed in the product), then retry the delivery (all its commands run again, as its products have them now) or mark it delivered.") },
  delivered: { label: msg("Delivered"), tone: "success", hint: msg("The plugin gave the items in game.") },
  refunded: { label: msg("Refunded"), tone: "muted", hint: msg("Money returned to the buyer, not counted in totals.") },
  held: { label: msg("Held"), tone: "danger", hint: msg("Held while the payment is disputed.") },
});

/** One of DELIVERY_STATUS from { delivered, refunded, held, error, attempts }. */
export function deliveryStatus(order) {
  if (!order) return "pending";
  if (order.refunded) return "refunded";
  if (order.delivered) return "delivered";
  if (order.held) return "held";
  if (order.error) return "failed";
  return Number(order.attempts) > 0 ? "sent" : "pending";
}

/** Whether "Retry delivery" applies: the order is still waiting for the plugin. */
export const canRetryDelivery = (status) => status === "pending" || status === "sent" || status === "failed";

const seconds = (value) => (Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : null);

/**
 * The steps of an order's delivery, oldest first, from the order (as /api/orders/[id] sends it, times in seconds)
 * and its events (as /api/orders/[id]/delivery sends them). Orders from before the history existed still read
 * created, delivered, refunded.
 */
export function deliveryTimeline(order, events = []) {
  if (!order) return [];
  const steps = [];
  const add = (type, at, extra = {}) => {
    const time = seconds(at);
    if (time) steps.push({ type, at: time, server: null, detail: null, ...extra });
  };
  add("created", order.date);
  for (const event of Array.isArray(events) ? events : []) {
    if (event && typeof event.type === "string") add(event.type, event.at, { server: event.server ?? null, detail: event.detail ?? null, by_you: event.by_you === true });
  }
  const delivered = order.delivered === "1" || order.delivered === true;
  if (delivered && !steps.some((step) => step.type === "delivered" || step.type === "manual")) {
    add(order.manual ? "manual" : "delivered", order.manual?.at ?? order.delivered_at, { server: order.manual ? null : order.server_ip ?? null });
  }
  add("disputed", order.disputed_at);
  if (order.dispute && order.dispute !== "open") add("dispute_closed", order.dispute_closed_at, { detail: order.dispute });
  add("refunded", order.refunded_at);
  // Steps at the same second keep the order they were added in.
  return steps.map((step, index) => ({ step, index })).sort((a, b) => a.step.at - b.step.at || a.index - b.index).map(({ step }) => step);
}
