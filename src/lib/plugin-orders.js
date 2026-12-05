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
  return jsonBytes(pluginOrder(order)) + ENVELOPE_BYTES > PLUGIN_PAGE_BYTES;
}

export function pageLimit(raw) {
  if (raw == null || raw === "") return PLUGIN_PAGE_SIZE;
  const value = Number(raw);
  if (!Number.isFinite(value)) return PLUGIN_PAGE_SIZE;
  return Math.min(PLUGIN_PAGE_SIZE, Math.max(1, Math.floor(value)));
}

export function buildPage(rows, limit) {
  const orders = [];
  const oversized = [];
  let total = ENVELOPE_BYTES;
  let last = null;
  let cut = false;
  for (const row of rows) {
    let item = pluginOrder(row);
    if (orderTooLarge(row)) {
      oversized.push(row.id);
      item = { ...item, actions: "", oversized: true };
    }
    const size = jsonBytes(item) + 1;
    if (orders.length > 0 && total + size > PLUGIN_PAGE_BYTES) {
      cut = true;
      break;
    }
    orders.push(item);
    total += size;
    last = row;
  }
  return { orders, oversized, last: cut || rows.length >= limit ? last : null };
}
