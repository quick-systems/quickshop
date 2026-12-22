// Product settings beyond the plain columns, stored in products.config (JSON). One place reads and checks them,
// so the editor, the storefront, checkout and the Stripe webhook all agree on prices and commands.
//
// config = {
//   variantLabel: "Duration",                       // the name of the choice, shown above the options
//   variants: [{ id, name, price, compareAtPrice?, commands? }],   // commands replace the product's own when set
//   bundle: [{ productId, quantity }],              // other products of the same store delivered with this one
//   minPerOrder: 2,                                  // fewest units one order can hold
//   sale: { percent? | price?, startsAt?, endsAt?, countdown? },   // a sale that starts and ends on its own
//   badge: "new" | "popular" | "limited" | "bestValue" | "sale", badgeText?: "Custom text",
//   featured: true,                                  // shown first and in the featured section
//   publishAt?, unpublishAt?,                         // the product shows only inside this window
//   position: 0,                                      // manual order in the store, lower first
// }
//
// Paid parts: variants, bundle and stock need advancedProducts; sale, publishAt and unpublishAt need
// scheduledPromotions. A store that loses the plan keeps what it set (sales and variants go on working), but can
// only remove those parts, not add or change them.
import { msg } from "@/lib/msg";
import { normaliseCommand } from "@/lib/product-commands";

export const CONFIG_LIMITS = Object.freeze({
  variants: 12,
  variantName: 40,
  variantLabel: 30,
  bundle: 10,
  bundleQuantity: 64,
  minPerOrder: 64,
  badgeText: 20,
  commands: 20,
  commandsLength: 1000,
  salePercentMin: 1,
  salePercentMax: 95,
  stockMax: 1_000_000,
  position: 100_000,
});

export const BADGES = Object.freeze(["new", "popular", "limited", "bestValue", "sale"]);

export const CONFIG_MESSAGES = {
  shape: msg("Product settings are not valid"),
  variants: `Use at most ${CONFIG_LIMITS.variants} options`,
  variantName: `Give every option a name of up to ${CONFIG_LIMITS.variantName} characters`,
  variantDuplicate: msg("Two options have the same name"),
  variantPrice: msg("Give every option a valid price"),
  variantCompare: msg("An option's original price has to be higher than its price"),
  variantLabel: `Keep the option title to ${CONFIG_LIMITS.variantLabel} characters`,
  commands: `Use at most ${CONFIG_LIMITS.commands} commands per option, ${CONFIG_LIMITS.commandsLength} characters in total`,
  bundle: `A bundle holds up to ${CONFIG_LIMITS.bundle} other products`,
  bundleQuantity: `Each bundle part holds 1 to ${CONFIG_LIMITS.bundleQuantity} units`,
  bundleSelf: msg("A bundle cannot contain itself"),
  bundleDuplicate: msg("A product is in the bundle twice"),
  minPerOrder: `Enter a minimum from 1 to ${CONFIG_LIMITS.minPerOrder}, or leave it empty`,
  minAboveMax: msg("The minimum per order is above the limit per order"),
  sale: msg("Set either a sale percent or a sale price"),
  salePriceVariants: msg("A product with options takes a sale percent, not a sale price"),
  salePercent: `Enter a sale percent from ${CONFIG_LIMITS.salePercentMin} to ${CONFIG_LIMITS.salePercentMax}`,
  salePrice: msg("The sale price has to be lower than the price"),
  saleDates: msg("The sale has to end after it starts"),
  date: msg("Enter a valid date"),
  publishDates: msg("The product has to leave the store after it appears"),
  badge: msg("Pick one of the badges"),
  badgeText: `Keep the badge text to ${CONFIG_LIMITS.badgeText} characters`,
  stock: `Enter stock from 0 to ${CONFIG_LIMITS.stockMax}, or leave it empty`,
};

const CONTROL = /[\u0000-\u001f\u007f]/;
const isObject = (value) => value != null && typeof value === "object" && !Array.isArray(value);
const isEmpty = (value) => value === null || value === undefined || value === "";

function cleanText(value, max) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text || text.length > max || CONTROL.test(text)) return null;
  return text;
}

function cleanDate(value) {
  if (isEmpty(value)) return { value: null };
  const date = new Date(value);
  if (typeof value !== "string" && typeof value !== "number") return { error: CONFIG_MESSAGES.date };
  if (Number.isNaN(date.getTime())) return { error: CONFIG_MESSAGES.date };
  return { value: date.toISOString() };
}

function cleanMoney(value, { min, max }) {
  if (isEmpty(value)) return null;
  const number = typeof value === "number" ? value : Number(String(value).replace(",", "."));
  if (!Number.isFinite(number) || number < min || number > max) return null;
  return Math.round(number * 100) / 100;
}

function cleanCommands(value) {
  if (isEmpty(value)) return { value: null };
  const lines = typeof value === "string" ? value.split(/\r\n|\r|\n/) : Array.isArray(value) ? value : null;
  if (!lines || lines.length > CONFIG_LIMITS.commands * 4 || !lines.every((line) => typeof line === "string")) {
    return { error: CONFIG_MESSAGES.commands };
  }
  const commands = [];
  for (const line of lines) {
    const command = normaliseCommand(line);
    if (!command) continue;
    if (CONTROL.test(command)) return { error: CONFIG_MESSAGES.commands };
    commands.push(command);
  }
  const text = commands.join("\n");
  if (commands.length > CONFIG_LIMITS.commands || text.length > CONFIG_LIMITS.commandsLength) return { error: CONFIG_MESSAGES.commands };
  return { value: text || null };
}

const variantId = () => `v_${Math.random().toString(36).slice(2, 10)}`;

/**
 * Checks config from the editor. prices = { min, max } for the store currency, price = the product's own price,
 * productId = the product being saved (null when new), maxPerOrder = its limit. Returns { value } (a clean config
 * or null) or { error }. Variant ids are kept when given, so carts and old orders keep pointing at them.
 */
export function parseProductConfig(input, { prices, price, productId = null, maxPerOrder = null } = {}) {
  if (isEmpty(input)) return { value: null };
  if (!isObject(input)) return { error: CONFIG_MESSAGES.shape };
  const range = prices ?? { min: 0.01, max: 100000 };
  const config = {};

  if (!isEmpty(input.variantLabel)) {
    const label = cleanText(input.variantLabel, CONFIG_LIMITS.variantLabel);
    if (!label) return { error: CONFIG_MESSAGES.variantLabel };
    config.variantLabel = label;
  }

  if (!isEmpty(input.variants)) {
    if (!Array.isArray(input.variants) || input.variants.length > CONFIG_LIMITS.variants) return { error: CONFIG_MESSAGES.variants };
    const seen = new Set();
    const ids = new Set();
    const variants = [];
    for (const raw of input.variants) {
      if (!isObject(raw)) return { error: CONFIG_MESSAGES.shape };
      const name = cleanText(raw.name, CONFIG_LIMITS.variantName);
      if (!name) return { error: CONFIG_MESSAGES.variantName };
      if (seen.has(name.toLowerCase())) return { error: CONFIG_MESSAGES.variantDuplicate };
      seen.add(name.toLowerCase());
      const variantPrice = cleanMoney(raw.price, range);
      if (variantPrice == null) return { error: CONFIG_MESSAGES.variantPrice };
      let compareAtPrice = null;
      if (!isEmpty(raw.compareAtPrice)) {
        compareAtPrice = cleanMoney(raw.compareAtPrice, { min: range.min, max: range.max });
        if (compareAtPrice == null || compareAtPrice <= variantPrice) return { error: CONFIG_MESSAGES.variantCompare };
      }
      const commands = cleanCommands(raw.commands);
      if (commands.error) return commands;
      let id = typeof raw.id === "string" && /^v_[a-z0-9]{4,16}$/.test(raw.id) ? raw.id : variantId();
      while (ids.has(id)) id = variantId();
      ids.add(id);
      variants.push({ id, name, price: variantPrice, ...(compareAtPrice != null ? { compareAtPrice } : {}), ...(commands.value ? { commands: commands.value } : {}) });
    }
    if (variants.length) config.variants = variants;
  }

  if (!isEmpty(input.bundle)) {
    if (!Array.isArray(input.bundle) || input.bundle.length > CONFIG_LIMITS.bundle) return { error: CONFIG_MESSAGES.bundle };
    const seen = new Set();
    const bundle = [];
    for (const raw of input.bundle) {
      if (!isObject(raw) || typeof raw.productId !== "string" || !/^prod_[a-z0-9]{1,32}$/.test(raw.productId)) return { error: CONFIG_MESSAGES.shape };
      if (productId && raw.productId === productId) return { error: CONFIG_MESSAGES.bundleSelf };
      if (seen.has(raw.productId)) return { error: CONFIG_MESSAGES.bundleDuplicate };
      seen.add(raw.productId);
      const quantity = isEmpty(raw.quantity) ? 1 : Number(raw.quantity);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > CONFIG_LIMITS.bundleQuantity) return { error: CONFIG_MESSAGES.bundleQuantity };
      bundle.push({ productId: raw.productId, quantity });
    }
    if (bundle.length) config.bundle = bundle;
  }

  if (!isEmpty(input.minPerOrder)) {
    const min = Number(input.minPerOrder);
    if (!Number.isInteger(min) || min < 1 || min > CONFIG_LIMITS.minPerOrder) return { error: CONFIG_MESSAGES.minPerOrder };
    if (maxPerOrder != null && min > maxPerOrder) return { error: CONFIG_MESSAGES.minAboveMax };
    if (min > 1) config.minPerOrder = min;
  }

  if (!isEmpty(input.sale)) {
    if (!isObject(input.sale)) return { error: CONFIG_MESSAGES.shape };
    const hasPercent = !isEmpty(input.sale.percent);
    const hasPrice = !isEmpty(input.sale.price);
    if (hasPercent === hasPrice) return { error: CONFIG_MESSAGES.sale };
    const sale = {};
    if (hasPercent) {
      const percent = Number(input.sale.percent);
      if (!Number.isInteger(percent) || percent < CONFIG_LIMITS.salePercentMin || percent > CONFIG_LIMITS.salePercentMax) {
        return { error: CONFIG_MESSAGES.salePercent };
      }
      sale.percent = percent;
    } else {
      const salePrice = cleanMoney(input.sale.price, range);
      if (salePrice == null || (price != null && salePrice >= Number(price))) return { error: CONFIG_MESSAGES.salePrice };
      if (config.variants) return { error: CONFIG_MESSAGES.salePriceVariants };
      sale.price = salePrice;
    }
    const startsAt = cleanDate(input.sale.startsAt);
    if (startsAt.error) return startsAt;
    const endsAt = cleanDate(input.sale.endsAt);
    if (endsAt.error) return endsAt;
    if (startsAt.value && endsAt.value && new Date(endsAt.value) <= new Date(startsAt.value)) return { error: CONFIG_MESSAGES.saleDates };
    if (startsAt.value) sale.startsAt = startsAt.value;
    if (endsAt.value) sale.endsAt = endsAt.value;
    if (input.sale.countdown === true && endsAt.value) sale.countdown = true;
    config.sale = sale;
  }

  if (!isEmpty(input.badge)) {
    if (!BADGES.includes(input.badge)) return { error: CONFIG_MESSAGES.badge };
    config.badge = input.badge;
    if (!isEmpty(input.badgeText)) {
      const text = cleanText(input.badgeText, CONFIG_LIMITS.badgeText);
      if (!text) return { error: CONFIG_MESSAGES.badgeText };
      config.badgeText = text;
    }
  }

  if (input.featured === true) config.featured = true;

  const publishAt = cleanDate(input.publishAt);
  if (publishAt.error) return publishAt;
  const unpublishAt = cleanDate(input.unpublishAt);
  if (unpublishAt.error) return unpublishAt;
  if (publishAt.value && unpublishAt.value && new Date(unpublishAt.value) <= new Date(publishAt.value)) return { error: CONFIG_MESSAGES.publishDates };
  if (publishAt.value) config.publishAt = publishAt.value;
  if (unpublishAt.value) config.unpublishAt = unpublishAt.value;

  if (!isEmpty(input.position)) {
    const position = Number(input.position);
    if (!Number.isInteger(position) || Math.abs(position) > CONFIG_LIMITS.position) return { error: CONFIG_MESSAGES.shape };
    if (position !== 0) config.position = position;
  }

  return { value: Object.keys(config).length ? config : null };
}

/** Checks a stock value from the editor: null for no limit, or a whole number of units left. */
export function parseStock(value) {
  if (isEmpty(value)) return { value: null };
  const stock = Number(value);
  if (!Number.isInteger(stock) || stock < 0 || stock > CONFIG_LIMITS.stockMax) return { error: CONFIG_MESSAGES.stock };
  return { value: stock };
}

/** The stored config of a product row, tolerant of null and of anything malformed. Never throws. */
export function productConfig(product) {
  const raw = product?.config;
  return isObject(raw) ? raw : {};
}

const at = (value) => {
  if (!value) return null;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : null;
};

/** Whether the product shows in the store now: not hidden, and inside its publish window. */
export function isPublished(product, now = new Date()) {
  if (!product || product.hidden) return false;
  const config = productConfig(product);
  const time = new Date(now).getTime();
  const from = at(config.publishAt);
  const until = at(config.unpublishAt);
  if (from != null && time < from) return false;
  if (until != null && time >= until) return false;
  return true;
}

/** The sale running now, or null. Dates are absolute instants (UTC), so every time zone sees the same window. */
export function activeSale(product, now = new Date()) {
  const sale = productConfig(product).sale;
  if (!isObject(sale)) return null;
  const time = new Date(now).getTime();
  const from = at(sale.startsAt);
  const until = at(sale.endsAt);
  if (from != null && time < from) return null;
  if (until != null && time >= until) return null;
  if (Number.isInteger(sale.percent) && sale.percent > 0 && sale.percent < 100) {
    return { percent: sale.percent, endsAt: sale.endsAt ?? null, countdown: sale.countdown === true && Boolean(sale.endsAt) };
  }
  const price = Number(sale.price);
  if (Number.isFinite(price) && price > 0) return { price, endsAt: sale.endsAt ?? null, countdown: sale.countdown === true && Boolean(sale.endsAt) };
  return null;
}

export const productVariants = (product) => {
  const variants = productConfig(product).variants;
  return Array.isArray(variants) ? variants.filter((variant) => isObject(variant) && typeof variant.id === "string") : [];
};

/** The chosen variant. A product with variants needs one; a product without takes none. Undefined when invalid. */
export function pickVariant(product, id) {
  const variants = productVariants(product);
  if (!variants.length) return id == null || id === "" ? null : undefined;
  return variants.find((variant) => variant.id === id);
}

const round2 = (value) => Math.round(value * 100) / 100;

/**
 * The price of one unit now, in major units, before any discount code: the variant's price (or the product's),
 * then the running sale. listPrice is the price before the sale, for the crossed-out label.
 */
export function unitPrice(product, variant = null, now = new Date()) {
  const base = Number(variant ? variant.price : product.price);
  const compareAt = variant ? variant.compareAtPrice : product.compareAtPrice;
  const sale = activeSale(product, now);
  let price = base;
  if (sale?.percent) price = round2(base * (1 - sale.percent / 100));
  else if (sale?.price != null && !variant) price = Math.min(base, sale.price);
  const was = compareAt != null && Number(compareAt) > price ? Number(compareAt) : price < base ? base : null;
  return { price, listPrice: was, sale };
}

/** The console commands one unit runs: the variant's own when it has them, else the product's. */
export function unitCommands(product, variant = null) {
  if (variant && typeof variant.commands === "string" && variant.commands.trim()) return variant.commands;
  return product.action ?? null;
}

/** Bundle parts as { productId, quantity }; the webhook adds their commands to each unit of the bundle. */
export const bundleParts = (product) => {
  const bundle = productConfig(product).bundle;
  return Array.isArray(bundle) ? bundle.filter((part) => isObject(part) && typeof part.productId === "string") : [];
};

export function minPerOrder(product) {
  const min = Number(productConfig(product).minPerOrder);
  return Number.isInteger(min) && min > 1 ? min : 1;
}

/** Which paid features a config (plus stock) uses, as plan feature keys. */
export function paidFeaturesUsed(config, stock = null) {
  const used = new Set();
  const value = isObject(config) ? config : {};
  if ((Array.isArray(value.variants) && value.variants.length) || (Array.isArray(value.bundle) && value.bundle.length) || stock != null) {
    used.add("advancedProducts");
  }
  if (value.sale || value.publishAt || value.unpublishAt) used.add("scheduledPromotions");
  return [...used];
}

const PAID_FIELDS = { advancedProducts: ["variants", "variantLabel", "bundle"], scheduledPromotions: ["sale", "publishAt", "unpublishAt"] };

// A list that only drops entries (each kept one unchanged) is a removal, which is always allowed: a store that lost
// the plan can delete one option or narrow a code's products without being asked to upgrade.
function keepsOnly(before, after) {
  if (!Array.isArray(before) || !Array.isArray(after)) return false;
  const stored = new Set(before.map((entry) => JSON.stringify(entry)));
  return after.every((entry) => stored.has(JSON.stringify(entry)));
}

/**
 * The paid features a save adds or changes, compared with what is stored. Removing a paid part is always allowed,
 * so a store that lost the plan can clean up; keeping it unchanged is allowed too.
 */
export function paidChanges(before, after, stockBefore = null, stockAfter = null) {
  const old = isObject(before) ? before : {};
  const next = isObject(after) ? after : {};
  const changed = new Set();
  for (const [feature, fields] of Object.entries(PAID_FIELDS)) {
    for (const field of fields) {
      if (next[field] == null) continue;
      if (JSON.stringify(next[field]) !== JSON.stringify(old[field] ?? null) && !keepsOnly(old[field], next[field])) changed.add(feature);
    }
  }
  // Setting stock, or changing how much is left, is a paid change; clearing it (no limit) never is.
  if (stockAfter != null && stockAfter !== stockBefore) changed.add("advancedProducts");
  return [...changed];
}

// Between a product and its option in order lines, receipts and Stripe: "VIP rank · 30 days".
export const VARIANT_JOIN = " · ";

/** The name a cart line, an order item and a receipt show: the product, then the option when there is one. */
export function itemName(product, variant = null) {
  const name = String(product?.name ?? "");
  return variant?.name ? `${name}${VARIANT_JOIN}${variant.name}` : name;
}

/** Units left to sell, or null when the product has no stock limit. */
export function stockLeft(product) {
  const stock = product?.stock;
  return Number.isInteger(stock) ? Math.max(0, stock) : null;
}
