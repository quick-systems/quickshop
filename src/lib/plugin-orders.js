import { openParts, partId, splitParts, unroutable } from "@/lib/order-delivery";

export const PLUGIN_PAGE_SIZE = 50;
export const PLUGIN_PAGE_BYTES = 512 * 1024;
export const CLAIM_TOKEN = /^[A-Za-z0-9-]{16,64}$/;

const ENVELOPE_BYTES = 256;

export function pluginOrder(order) {
  return {
    id: order.id,
    product: order.productName,
    nickname: order.nickname ?? "",
    server: order.serverIp ?? "",
    actions: order.actions ?? "",
  };
}

function jsonBytes(value) {
  return Buffer.byteLength(JSON.stringify(value), "utf8");
}

export function orderTooLarge(order) {
  return itemTooLarge(pluginOrder(order));
}

export function itemTooLarge(item) {
  return jsonBytes(item) + ENVELOPE_BYTES > PLUGIN_PAGE_BYTES;
}

/** One part of a split order, shaped like any other order so every plugin version can claim it. */
export function pluginPart(order, part) {
  return {
    id: partId(order.id, part.index),
    product: order.productName,
    nickname: order.nickname ?? "",
    server: part.server,
    actions: JSON.stringify(part.actions),
  };
}

/**
 * What the plugin API lists for one undelivered order: the order itself, the
 * parts of a split order still waiting for `ip` (all of them without one), or
 * nothing for an order recorded across servers before orders were split.
 */
export function pluginItems(order, ip = null) {
  if (splitParts(order)) return openParts(order, ip).map((part) => pluginPart(order, part));
  if (unroutable(order)) return [];
  if (ip && order.serverIp && order.serverIp !== ip) return [];
  return [pluginOrder(order)];
}

export function pageLimit(raw) {
  if (raw == null || raw === "") return PLUGIN_PAGE_SIZE;
  const value = Number(raw);
  if (!Number.isFinite(value)) return PLUGIN_PAGE_SIZE;
  return Math.min(PLUGIN_PAGE_SIZE, Math.max(1, Math.floor(value)));
}

// The parts of one order always land on the same page, so the cursor, which
// names an order, never skips half of one.
export function buildPage(rows, limit, expand = (row) => [pluginOrder(row)]) {
  const orders = [];
  const oversized = [];
  let total = ENVELOPE_BYTES;
  let last = null;
  let cut = false;
  for (const row of rows) {
    const items = expand(row).map((item) => (itemTooLarge(item) ? { ...item, actions: "", oversized: true } : item));
    const size = items.reduce((sum, item) => sum + jsonBytes(item) + 1, 0);
    if (orders.length > 0 && total + size > PLUGIN_PAGE_BYTES) {
      cut = true;
      break;
    }
    for (const item of items) if (item.oversized) oversized.push(item.id);
    orders.push(...items);
    total += size;
    last = row;
  }
  return { orders, oversized, last: cut || rows.length >= limit ? last : null };
}
