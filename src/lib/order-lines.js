// Turns a paid (or free) cart into what an order row holds: the items the buyer sees, the console commands the
// plugin runs, the server they run on and how many units of each product leave stock. Checkout's free path and
// the Stripe webhook both build orders here, so an option's commands, bundle parts and stock behave the same.
import { bundleParts, itemName, pickVariant, stockLeft, unitCommands } from "@/lib/product-config";
import { orderActionLines, orderActions } from "@/lib/product-commands";
import { deliveryState, splitActions, splitParts } from "@/lib/order-delivery";
import { cartServerIp, heldServerIp } from "@/lib/order-routing";

export const ORDER_PRODUCT_FIELDS = Object.freeze({
  id: true,
  name: true,
  action: true,
  price: true,
  hidden: true,
  maxPerOrder: true,
  categoryId: true,
  config: true,
  stock: true,
  category: { select: { internalIp: true } },
});

/**
 * The products of a cart by id, plus the parts of any bundle in it. Bundles hold plain products only (the editor
 * refuses nesting), so one extra read is enough. Products of another shop are never returned.
 */
export async function loadOrderProducts(db, shopId, productIds, select = ORDER_PRODUCT_FIELDS) {
  const ids = [...new Set(productIds.filter((id) => typeof id === "string" && id))];
  const byId = new Map();
  if (!ids.length) return byId;
  for (const row of await db.product.findMany({ where: { id: { in: ids }, shopId }, select })) byId.set(row.id, row);
  const partIds = [...new Set(ids.flatMap((id) => bundleParts(byId.get(id)).map((part) => part.productId)))].filter((id) => !byId.has(id));
  if (partIds.length) {
    for (const row of await db.product.findMany({ where: { id: { in: partIds }, shopId }, select })) {
      if (!byId.has(row.id)) byId.set(row.id, row);
    }
  }
  return byId;
}

/** The parts a bundle delivers per unit, skipping parts that are gone or are bundles themselves. */
export function deliveredParts(product, byId) {
  const parts = [];
  for (const part of bundleParts(product)) {
    const partProduct = byId.get(part.productId);
    if (!partProduct || partProduct.id === product.id || bundleParts(partProduct).length) continue;
    parts.push({ product: partProduct, quantity: part.quantity });
  }
  return parts;
}

/** Units each product needs, bundle parts included: productId to quantity. */
export function stockDemand(lines, byId) {
  const demand = new Map();
  const add = (id, quantity) => demand.set(id, (demand.get(id) ?? 0) + quantity);
  for (const line of lines) {
    const product = byId.get(line.productId);
    if (!product) continue;
    add(product.id, line.quantity);
    for (const part of deliveredParts(product, byId)) add(part.product.id, line.quantity * part.quantity);
  }
  return demand;
}

/** The first product a cart wants more of than is left, as { product, left }, or null. */
export function stockShortage(demand, byId) {
  for (const [id, quantity] of demand) {
    const product = byId.get(id);
    const left = stockLeft(product);
    if (left != null && left < quantity) return { product, left };
  }
  return null;
}

const round2 = (value) => Math.round(value * 100) / 100;

/**
 * cart = [{ productId, variantId, quantity, paidMinor? }]. The option picks the name and the commands; each unit of
 * a bundle also runs every part's commands with the part's own name and price, on the part's own server. When the
 * commands land on more than one server the order is split, like a cart whose mode moved during payment.
 * unit is 100 for currencies with cents and 1 for zero-decimal ones; paidMinor (what the buyer paid for the line)
 * prices the order items when known, else the list price is used.
 */
export function buildOrder(cart, byId, { shop = "", currency = "", orderId = "", unit = 100 } = {}) {
  const commandLines = [];
  const items = [];
  for (const line of cart) {
    const product = byId.get(line.productId);
    if (!product) continue;
    const variant = pickVariant(product, line.variantId) ?? null;
    const quantity = Math.max(1, Math.floor(Number(line.quantity)) || 1);
    const name = itemName(product, variant);
    const listPrice = Number(variant ? variant.price : product.price);
    const paid = Number.isInteger(line.paidMinor) ? round2(line.paidMinor / quantity / unit) : null;
    items.push({
      productId: product.id,
      name,
      qty: quantity,
      price: paid ?? listPrice,
      ...(variant ? { variantId: variant.id, variant: variant.name } : {}),
    });
    commandLines.push({ product, qty: quantity, commands: unitCommands(product, variant), name, price: listPrice });
    for (const part of deliveredParts(product, byId)) commandLines.push({ product: part.product, qty: quantity * part.quantity });
  }

  const route = cartServerIp(commandLines.map((line) => line.product));
  const options = { shop, currency, orderId };
  const actions = route.mixed ? splitActions(orderActionLines(commandLines, options)) : orderActions(commandLines, options);
  const totalQty = items.reduce((sum, item) => sum + item.qty, 0);
  const first = items[0];
  const single = items.length === 1 && first.qty === 1;
  return {
    items,
    actions,
    commandLines,
    route,
    serverIp: route.mixed ? heldServerIp(route.ips) : route.serverIp,
    demand: stockDemand(cart, byId),
    single,
    productName: single ? first.name : `${first?.name || "Order"}${totalQty > 1 ? ` + ${totalQty - 1} more` : ""}`,
  };
}

function storedActions(actions) {
  if (typeof actions !== "string" || !actions) return null;
  try {
    const value = JSON.parse(actions);
    return Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

/** The product ids an order's items name: what refreshOrderActions needs loaded. */
export function orderItemProductIds(order) {
  const items = Array.isArray(order?.items) ? order.items : [];
  return items.map((item) => item?.productId).filter((id) => typeof id === "string" && id);
}

/**
 * The commands an order that still waits for delivery runs now, rebuilt from its items and the products as they
 * are today (byId from loadOrderProducts), so a command the seller fixed after a failure is the one "Retry
 * delivery" sends. Returns { actions, serverIp }, or { kept } with the reason the order keeps the commands it was
 * bought with: a product or option of it is gone, nothing has commands any more, or the waiting parts of a
 * partly delivered split order cannot be matched. Parts a server already claimed keep their commands.
 */
export function refreshOrderActions(order, byId, { shop = "" } = {}) {
  const items = Array.isArray(order?.items) ? order.items : [];
  if (!items.length) return { kept: "no-items" };
  const state = deliveryState(order.claimToken);
  if (state.manual) return { kept: "delivered" };
  const cart = [];
  for (const item of items) {
    const product = byId.get(item?.productId);
    const variantId = item?.variantId ?? null;
    if (!product || (variantId != null && !pickVariant(product, variantId))) return { kept: "product-gone" };
    cart.push({ productId: product.id, variantId, quantity: item.qty });
  }
  const built = buildOrder(cart, byId, { shop, currency: order.currency ?? "", orderId: order.id });
  if (!built.actions.length) return { kept: "no-commands" };
  if (!Object.keys(state.parts).length) return { actions: JSON.stringify(built.actions), serverIp: built.serverIp };

  // A split order with delivered parts: the waiting parts take the new commands of the server modes they hold,
  // on their own server. Anything that does not match one to one keeps the old commands, so nothing is lost or
  // run twice.
  const old = splitParts(order) ? storedActions(order.actions) : null;
  if (!old) return { kept: "split" };
  const delivered = (action) => Boolean(state.parts[action.part]);
  const done = new Set();
  const waiting = new Map();
  for (const action of old) {
    if (!action || !Object.hasOwn(action, "mode")) return { kept: "split" };
    const key = action.mode ?? "";
    if (delivered(action)) {
      done.add(key);
      continue;
    }
    const target = waiting.get(key);
    if (target && target.part !== action.part) return { kept: "split" };
    waiting.set(key, { part: action.part, server: action.server });
  }
  if ([...waiting.keys()].some((key) => done.has(key))) return { kept: "split" };

  const fresh = splitActions(orderActionLines(built.commandLines, { shop, currency: order.currency ?? "", orderId: order.id }));
  const modes = new Set(fresh.map((action) => action.mode ?? ""));
  if (modes.size !== done.size + waiting.size || [...modes].some((key) => !done.has(key) && !waiting.has(key))) return { kept: "split" };
  const next = fresh
    .filter((action) => waiting.has(action.mode ?? ""))
    .map((action) => {
      const target = waiting.get(action.mode ?? "");
      return { ...action, part: target.part, server: target.server };
    });
  const filled = new Set(next.map((action) => action.part));
  if ([...waiting.values()].some((target) => !filled.has(target.part))) return { kept: "split" };
  return { actions: JSON.stringify([...old.filter(delivered), ...next]), serverIp: order.serverIp ?? null };
}

/**
 * Takes the units an order needs out of stock, inside the order's transaction. Each update only succeeds while
 * enough is left, so two orders can never sell the same last unit. strict (a free order, nothing charged yet)
 * returns the products that ran short so the caller can refuse; otherwise (a paid order, which is always
 * recorded) a short product is set to 0 and returned for the log.
 */
export async function takeStock(tx, demand, byId, { strict = false } = {}) {
  const short = [];
  for (const [id, quantity] of demand) {
    if (stockLeft(byId.get(id)) == null) continue;
    const taken = await tx.product.updateMany({ where: { id, stock: { gte: quantity } }, data: { stock: { decrement: quantity } } });
    if (taken.count) continue;
    const row = await tx.product.findUnique({ where: { id }, select: { stock: true } });
    // The seller removed the limit (or the product) since it was read: nothing to take.
    if (row?.stock == null) continue;
    short.push(id);
    if (!strict) await tx.product.updateMany({ where: { id, stock: { not: null } }, data: { stock: 0 } });
  }
  return short;
}
