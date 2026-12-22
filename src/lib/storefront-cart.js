// The buyer's side of the catalog: cart lines, quantity rules, badges, search, sort and the sale countdown.
// Pure functions over the products storefrontProduct() sends, with no imports, so the client bundle stays small,
// tests run them directly, and the browser follows the same rules checkout enforces on the server.

/** The most units of one product a cart can hold, the same cap checkout applies. */
export const MAX_UNITS = 64;

/** The most lines a cart keeps, the same cap checkout reads. */
export const MAX_LINES = 20;

/** Products added in the last 14 days get the "New" badge. */
export const NEW_FOR_MS = 14 * 24 * 60 * 60 * 1000;

/** At or below this many units left, the store says how many are left. */
export const LOW_STOCK = 10;

export const SORTS = Object.freeze(["featured", "newest", "priceAsc", "priceDesc"]);

const STORAGE_VERSION = 1;

/** One cart line per product and option: "prod_1" or "prod_1:v_ab12". Neither id can hold a colon. */
export function cartKey(productId, variantId = null) {
  return variantId ? `${productId}:${variantId}` : productId;
}

export function splitCartKey(key) {
  const text = String(key);
  const at = text.indexOf(":");
  return at === -1 ? { productId: text, variantId: null } : { productId: text.slice(0, at), variantId: text.slice(at + 1) || null };
}

/** The storage key of a shop's cart, so two stores on one browser never share a cart. */
export const cartStorageKey = (shopId) => `qs-cart:${shopId}`;

const variantsOf = (product) => (Array.isArray(product?.variants) ? product.variants : []);

/** The chosen option of a product, null for a product without options, undefined when the choice is not valid. */
export function lineVariant(product, variantId) {
  const variants = variantsOf(product);
  if (!variants.length) return variantId ? undefined : null;
  return variants.find((variant) => variant.id === variantId);
}

export const isSoldOut = (product) => product?.stockLeft === 0;

/** The most units of a product one order can hold: its own limit, the stock left and the checkout cap. */
export function unitLimit(product) {
  let limit = MAX_UNITS;
  if (Number.isInteger(product?.maxPerOrder) && product.maxPerOrder > 0) limit = Math.min(limit, product.maxPerOrder);
  if (Number.isInteger(product?.stockLeft) && product.stockLeft >= 0) limit = Math.min(limit, product.stockLeft);
  return limit;
}

export const unitMinimum = (product) => (Number.isInteger(product?.minPerOrder) && product.minPerOrder > 1 ? product.minPerOrder : 1);

/** Whether a product can be bought at all: not sold out, and its minimum fits under its limit. */
export const isAddable = (product) => Boolean(product) && !isSoldOut(product) && unitMinimum(product) <= unitLimit(product);

/** Whether one more unit fits, given how many units of the product the cart already holds (all options together). */
export function canAddMore(product, quantity) {
  return isAddable(product) && (quantity || 0) < unitLimit(product);
}

/** Units of one product in the cart, all its options together: limits, stock and minimums count per product. */
export function productUnits(cart, productId) {
  let units = 0;
  for (const [key, quantity] of Object.entries(cart ?? {})) if (splitCartKey(key).productId === productId) units += quantity;
  return units;
}

/** How many units an add puts in: the product's minimum the first time, one after that, never past its limit. */
export function addStep(product, units) {
  if (!canAddMore(product, units)) return 0;
  const step = units > 0 ? 1 : unitMinimum(product);
  return Math.min(step, unitLimit(product) - units);
}

/** The cart after adding to a line, or the same cart when nothing fits. */
export function addToCart(cart, product, variantId = null) {
  if (!product || lineVariant(product, variantId) === undefined) return cart;
  const key = cartKey(product.id, variantId);
  if (!cart[key] && Object.keys(cart).length >= MAX_LINES) return cart;
  const step = addStep(product, productUnits(cart, product.id));
  if (!step) return cart;
  return { ...cart, [key]: (cart[key] || 0) + step };
}

/**
 * The cart after taking one unit off a line. A product cannot drop below its minimum: the step that would take it
 * there removes the line instead, so the buyer never holds a quantity checkout refuses.
 */
export function removeOne(cart, product, key) {
  if (!cart[key]) return cart;
  const next = { ...cart };
  const units = product ? productUnits(cart, product.id) : cart[key];
  if (cart[key] <= 1 || units - 1 < unitMinimum(product)) delete next[key];
  else next[key] = cart[key] - 1;
  return next;
}

export function removeLine(cart, key) {
  if (!(key in cart)) return cart;
  const next = { ...cart };
  delete next[key];
  return next;
}

const roundMoney = (value) => Math.round(value * 100) / 100;

/** Cart lines with their product, option, unit and line price, in the order they were added, and the subtotal. */
export function cartLines(cart, byId) {
  const lines = [];
  let subtotal = 0;
  for (const [key, quantity] of Object.entries(cart ?? {})) {
    const { productId, variantId } = splitCartKey(key);
    const product = byId[productId];
    const variant = lineVariant(product, variantId);
    if (!product || variant === undefined) continue;
    const unit = Number(variant ? variant.price : product.price) || 0;
    const total = roundMoney(unit * quantity);
    subtotal += total;
    lines.push({ key, product, variant, quantity, unit, total });
  }
  return { lines, subtotal: roundMoney(subtotal), units: lines.reduce((sum, line) => sum + line.quantity, 0) };
}

/** The items checkout and the discount preview read: [{ product_id, variant_id?, quantity }]. */
export function cartItems(cart) {
  return Object.entries(cart ?? {}).map(([key, quantity]) => {
    const { productId, variantId } = splitCartKey(key);
    return variantId ? { product_id: productId, variant_id: variantId, quantity } : { product_id: productId, quantity };
  });
}

/** Products in the cart below their minimum, as [{ product, units, min }]. */
export function belowMinimum(cart, byId) {
  const seen = new Map();
  for (const key of Object.keys(cart ?? {})) {
    const { productId } = splitCartKey(key);
    if (seen.has(productId) || !byId[productId]) continue;
    const units = productUnits(cart, productId);
    const min = unitMinimum(byId[productId]);
    seen.set(productId, units < min ? { product: byId[productId], units, min } : null);
  }
  return [...seen.values()].filter(Boolean);
}

/**
 * A stored or hand-made cart checked against the products on sale now. Unknown, unpublished and sold out products
 * and options that no longer exist are dropped; quantities are whole numbers held to each product's limit, and a
 * product below its minimum is raised to it when that fits, else dropped.
 */
export function cleanCart(raw, byId) {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const cart = {};
  const used = new Map();
  for (const [key, value] of Object.entries(source)) {
    if (Object.keys(cart).length >= MAX_LINES) break;
    const { productId, variantId } = splitCartKey(key);
    const product = byId[productId];
    if (!product || !isAddable(product) || lineVariant(product, variantId) === undefined) continue;
    const quantity = Number(value);
    if (!Number.isInteger(quantity) || quantity < 1) continue;
    const room = unitLimit(product) - (used.get(productId) ?? 0);
    if (room <= 0) continue;
    const kept = Math.min(quantity, room);
    cart[cartKey(productId, variantId)] = kept;
    used.set(productId, (used.get(productId) ?? 0) + kept);
  }
  for (const { product, units, min } of belowMinimum(cart, byId)) {
    const first = Object.keys(cart).find((key) => splitCartKey(key).productId === product.id);
    if (min <= unitLimit(product)) cart[first] += min - units;
    else for (const key of Object.keys(cart)) if (splitCartKey(key).productId === product.id) delete cart[key];
  }
  return cart;
}

export function serializeCart(cart) {
  return JSON.stringify({ v: STORAGE_VERSION, lines: cart ?? {} });
}

/** A cart read back from storage: an object of lines, or an empty cart for anything unreadable or from elsewhere. */
export function parseStoredCart(text) {
  if (typeof text !== "string" || !text) return {};
  try {
    const value = JSON.parse(text);
    if (value?.v !== STORAGE_VERSION || !value.lines || typeof value.lines !== "object" || Array.isArray(value.lines)) return {};
    return value.lines;
  } catch {
    return {};
  }
}

/** Whole percent between a list price and a lower price, or null. */
export function percentOff(listPrice, price) {
  const list = Number(listPrice);
  const now = Number(price);
  if (!Number.isFinite(list) || !Number.isFinite(now) || list <= 0 || now >= list) return null;
  const percent = Math.round(((list - now) / list) * 100);
  return percent > 0 ? percent : null;
}

/**
 * The badges a card shows, in order: sold out, the sale's percent off, the seller's badge (with their own text when
 * set) and "New" for a recent product. A seller badge that says the same as a computed one is shown once.
 */
export function productBadges(product) {
  if (!product) return [];
  const badges = [];
  if (isSoldOut(product)) badges.push({ kind: "soldOut" });
  const percent = Number.isInteger(product.percentOff) && product.percentOff > 0 ? product.percentOff : null;
  if (percent) badges.push({ kind: "sale", percent });
  const own = product.badge;
  const text = typeof product.badgeText === "string" && product.badgeText.trim() ? product.badgeText.trim() : null;
  if (own && !(own === "sale" && percent && !text)) badges.push({ kind: own, text });
  if (product.isNew && own !== "new") badges.push({ kind: "new" });
  return badges;
}

// Letters that do not split into a base letter and an accent, so "zolw" finds "Żółw" and "oy" finds "Øy".
const LETTERS = { ł: "l", ø: "o", đ: "d", ß: "ss", æ: "ae", œ: "oe", ı: "i" };

const fold = (text) =>
  String(text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[łøđßæœı]/g, (letter) => LETTERS[letter]);

/** Products whose name, description or option names hold every word of the query, in their order. */
export function searchProducts(products, query) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return products;
  return products.filter((product) => {
    const haystack = fold([product.name, product.description, ...variantsOf(product).map((variant) => variant.name)].join(" "));
    return words.every((word) => haystack.includes(word));
  });
}

const time = (value) => {
  const at = value ? new Date(value).getTime() : NaN;
  return Number.isFinite(at) ? at : 0;
};

/** Products in the chosen order. Ties keep the store's own order, which is the order they arrive in. */
export function sortProducts(products, sort) {
  const indexed = products.map((product, index) => ({ product, index }));
  const compare = {
    featured: (a, b) => Number(Boolean(b.product.featured)) - Number(Boolean(a.product.featured)),
    newest: (a, b) => time(b.product.createdAt) - time(a.product.createdAt),
    priceAsc: (a, b) => (Number(a.product.price) || 0) - (Number(b.product.price) || 0),
    priceDesc: (a, b) => (Number(b.product.price) || 0) - (Number(a.product.price) || 0),
  }[sort];
  if (!compare) return products;
  return indexed.sort((a, b) => compare(a, b) || a.index - b.index).map((item) => item.product);
}

/**
 * Time left until an absolute instant, split for display, or null once it has passed. endsAt is an ISO instant, so
 * the buyer's time zone and clock format never change when a sale ends.
 */
export function timeLeft(endsAt, now = Date.now()) {
  const left = time(endsAt) - Number(now);
  if (!(left > 0)) return null;
  const seconds = Math.floor(left / 1000);
  return { ms: left, days: Math.floor(seconds / 86400), hours: Math.floor((seconds % 86400) / 3600), minutes: Math.floor((seconds % 3600) / 60), seconds: seconds % 60 };
}

const pad = (value) => String(value).padStart(2, "0");

/** "03:04:05", or "03:04" without seconds; days are said apart, in words. */
export function clockText(left, { seconds = true } = {}) {
  if (!left) return "";
  const parts = [pad(left.hours), pad(left.minutes)];
  if (seconds) parts.push(pad(left.seconds));
  return parts.join(":");
}
