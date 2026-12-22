// Discount code rules beyond the plain percent, stored in promo_codes.rules (JSON). One place reads and checks
// them, so the dashboard, the storefront preview and checkout all agree on what a code takes off.
//
// rules = {
//   amountOff?: 15,                  // fixed amount off the eligible items, store currency major units
//   startsAt?: "2026-12-24T00:00:00.000Z",   // the code works from this instant (expiresAt stays a column)
//   minCart?: 20,                    // cart total before the discount, major units
//   productIds?: ["prod_..."],       // the code discounts only these products...
//   categoryIds?: ["cat_..."],       // ...or products in these categories; both empty means every product
//   perBuyerLimit?: 1,               // uses per in-game nickname, case-insensitive
//   stackWithSales?: true,           // when false or absent, items on a scheduled sale get no code discount
// }
//
// A code is either a percent (discountPercent 1-100) or a fixed amount (rules.amountOff, discountPercent 0).
// rules null is the plain code every store had before rules existed: the percent comes off every line, sale or
// not. Every rule here is the Pro feature "advancedCoupons"; percent, usage limit and expiry stay free. A store
// that loses the plan keeps its rules working, and may remove them but not add or change them.
//
// Money is integer minor units everywhere below (cents, or whole yen), so totals never drift.
import { msg } from "@/lib/msg";
import { formatMoney, minorUnitFactor } from "@/lib/currencies";

export const RULE_LIMITS = Object.freeze({
  productIds: 200,
  categoryIds: 50,
  perBuyerLimit: 1000,
});

export const RULE_KEYS = Object.freeze(["amountOff", "startsAt", "minCart", "productIds", "categoryIds", "perBuyerLimit", "stackWithSales"]);

export const RULE_MESSAGES = {
  shape: msg("Discount code rules are not valid"),
  amountOff: msg("Enter a valid amount off"),
  minCart: msg("Enter a valid minimum cart value, or leave it empty"),
  date: msg("Enter a valid date"),
  ids: msg("Pick products and categories from this store"),
  productIds: `Pick at most ${RULE_LIMITS.productIds} products`,
  categoryIds: `Pick at most ${RULE_LIMITS.categoryIds} categories`,
  perBuyerLimit: `Uses per player must be a whole number from 1 to ${RULE_LIMITS.perBuyerLimit}, or empty for no limit`,
  stackWithSales: msg("Choose whether the code also discounts items on sale"),
};

// What the storefront shows when a code cannot apply. Stable English: the routes translate them with
// storefrontMessage, and min_cart fills {amount}.
export const PROMO_REASONS = Object.freeze({
  not_started: "That code is not active yet",
  expired: "That code has expired",
  used_up: "That code has been used up",
  min_cart: "This code needs a cart of at least {amount}",
  no_eligible_items: "That code does not apply to the items in your cart",
  buyer_limit: "You have already used this code",
});

const isObject = (value) => value != null && typeof value === "object" && !Array.isArray(value);
const isEmpty = (value) => value === null || value === undefined || value === "";

function cleanMoney(value, { min, max }) {
  if (isEmpty(value)) return null;
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value.trim().replace(",", ".")) : NaN;
  if (!Number.isFinite(number) || number < min || number > max) return undefined;
  return Math.round(number * 100) / 100;
}

function cleanDate(value) {
  if (isEmpty(value)) return { value: null };
  if (typeof value !== "string" && typeof value !== "number") return { error: RULE_MESSAGES.date };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { error: RULE_MESSAGES.date };
  return { value: date.toISOString() };
}

function cleanIds(value, max, message) {
  if (isEmpty(value)) return { value: [] };
  if (!Array.isArray(value)) return { error: RULE_MESSAGES.ids };
  const ids = new Set();
  for (const id of value) {
    if (typeof id !== "string" || !id.trim() || id.length > 64) return { error: RULE_MESSAGES.ids };
    ids.add(id.trim());
  }
  if (ids.size > max) return { error: message };
  // Sorted, so saving the same picks twice stores the same value and a plan check sees no change.
  return { value: [...ids].sort() };
}

/**
 * Checks rules from the dashboard. prices = { min, max } for the store currency (priceRange). Returns
 * { value } (clean rules, or null for a plain code) or { error }. Product and category ids are only checked for
 * shape here; the route checks they belong to the store.
 */
export function parsePromoRules(input, { prices } = {}) {
  if (isEmpty(input)) return { value: null };
  if (!isObject(input)) return { error: RULE_MESSAGES.shape };
  const range = prices ?? { min: 0.01, max: 100000 };
  const rules = {};

  const amountOff = cleanMoney(input.amountOff, range);
  if (amountOff === undefined) return { error: RULE_MESSAGES.amountOff };
  if (amountOff != null) rules.amountOff = amountOff;

  const minCart = cleanMoney(input.minCart, { min: 0, max: range.max * 100 });
  if (minCart === undefined) return { error: RULE_MESSAGES.minCart };
  if (minCart) rules.minCart = minCart;

  const startsAt = cleanDate(input.startsAt);
  if (startsAt.error) return startsAt;
  if (startsAt.value) rules.startsAt = startsAt.value;

  const products = cleanIds(input.productIds, RULE_LIMITS.productIds, RULE_MESSAGES.productIds);
  if (products.error) return products;
  if (products.value.length) rules.productIds = products.value;

  const categories = cleanIds(input.categoryIds, RULE_LIMITS.categoryIds, RULE_MESSAGES.categoryIds);
  if (categories.error) return categories;
  if (categories.value.length) rules.categoryIds = categories.value;

  if (!isEmpty(input.perBuyerLimit)) {
    const limit = Number(input.perBuyerLimit);
    if (typeof input.perBuyerLimit === "boolean" || !Number.isInteger(limit) || limit < 1 || limit > RULE_LIMITS.perBuyerLimit) {
      return { error: RULE_MESSAGES.perBuyerLimit };
    }
    rules.perBuyerLimit = limit;
  }

  if (input.stackWithSales !== undefined && input.stackWithSales !== null && typeof input.stackWithSales !== "boolean") {
    return { error: RULE_MESSAGES.stackWithSales };
  }
  const others = Object.keys(rules).length > 0;
  // A code with no other rule stacks with sales like every plain code always has, so stackWithSales true alone is
  // the plain code (null). With other rules, absent means false; only true is stored.
  if (others) {
    if (input.stackWithSales === true) rules.stackWithSales = true;
  } else if (input.stackWithSales === false) {
    rules.stackWithSales = false;
  }

  return { value: Object.keys(rules).length ? rules : null };
}

/** Whether stored rules use anything beyond a plain code (the Pro feature advancedCoupons). */
export function advancedRulesUsed(rules) {
  if (!isObject(rules)) return false;
  if (rules.amountOff != null || rules.startsAt || rules.minCart || rules.perBuyerLimit != null) return true;
  if ((Array.isArray(rules.productIds) && rules.productIds.length) || (Array.isArray(rules.categoryIds) && rules.categoryIds.length)) return true;
  return rules.stackWithSales === false;
}

// A list that only drops entries (each kept one unchanged) is a removal, which is always allowed: a store that lost
// the plan can delete one option or narrow a code's products without being asked to upgrade.
function keepsOnly(before, after) {
  if (!Array.isArray(before) || !Array.isArray(after)) return false;
  const stored = new Set(before.map((entry) => JSON.stringify(entry)));
  return after.every((entry) => stored.has(JSON.stringify(entry)));
}

/**
 * The rule keys a save adds or changes, compared with what is stored. Removing a rule is always allowed, so a
 * store that lost the plan can clean up; keeping one unchanged is allowed too.
 */
export function advancedRuleChanges(before, after) {
  const old = isObject(before) ? before : {};
  const next = isObject(after) ? after : {};
  const changed = [];
  for (const key of RULE_KEYS) {
    if (next[key] == null) continue;
    if (JSON.stringify(next[key]) !== JSON.stringify(old[key] ?? null) && !keepsOnly(old[key], next[key])) changed.push(key);
  }
  return changed;
}

/** The stored rules of a code row, tolerant of null and of anything malformed. Never throws. */
export function promoRules(code) {
  return isObject(code?.rules) ? code.rules : null;
}

/** "percent" or "amount". */
export const promoKind = (code) => (promoRules(code)?.amountOff != null ? "amount" : "percent");

const at = (value) => {
  if (!value) return null;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : null;
};

const minor = (major, unit) => Math.round(Number(major) * unit);

function unitFor(options) {
  if (Number.isInteger(options?.unit) && options.unit > 0) return options.unit;
  if (options?.currency) return minorUnitFactor(options.currency);
  return 100;
}

const refuse = (reason, vars) => ({ ok: false, reason, message: PROMO_REASONS[reason], ...(vars ? { vars } : {}) });

/** Whether a line can take the code: inside its product and category limits, and not on sale unless it stacks. */
function eligible(rules, line) {
  if (!rules) return true;
  if (line.onSale && rules.stackWithSales !== true) return false;
  const products = Array.isArray(rules.productIds) ? rules.productIds : [];
  const categories = Array.isArray(rules.categoryIds) ? rules.categoryIds : [];
  if (!products.length && !categories.length) return true;
  return products.includes(line.productId) || (line.categoryId != null && categories.includes(line.categoryId));
}

/**
 * Splits discountMinor across units worth unitMinor each so the parts sum exactly: some units take one minor
 * unit more than others. Returns one or two { unitMinor, quantity } entries.
 */
function spreadOverLine(unitMinor, quantity, discountMinor) {
  const base = Math.floor(discountMinor / quantity);
  const extra = discountMinor - base * quantity;
  const parts = [];
  if (extra > 0) parts.push({ unitMinor: unitMinor - base - 1, quantity: extra });
  if (quantity - extra > 0) parts.push({ unitMinor: unitMinor - base, quantity: quantity - extra });
  return parts;
}

/**
 * Applies a code to a cart.
 *
 * code = { id, discountPercent, expiresAt, usageLimit, usedCount, rules }
 * lines = [{ key, productId, categoryId, unitMinor, quantity, onSale }], unitMinor the price of one unit now
 *   (after any running sale), integer minor units.
 * options = { now, buyerUses, currency | unit, checkUsage }
 *   buyerUses: how often this buyer used the code (buyerUses() below); leave it out to skip that check.
 *   currency or unit: the store currency, or minor units per major unit, for minCart and amountOff.
 *   checkUsage: false skips the usage limit check, for checkout, where reservePromoUse decides (it can free
 *   stale reservations first).
 *
 * Returns { ok: true, lines: [{ key, unitMinor, quantity }], discountMinor } with every input line (a line may
 * come back as two entries whose unit prices differ by one minor unit), or { ok: false, reason, message, vars? }.
 * A full discount gives lines at unitMinor 0; checkout takes those through its free-order path.
 */
export function applyPromo(code, lines, options = {}) {
  const now = new Date(options.now ?? Date.now()).getTime();
  const unit = unitFor(options);
  const rules = promoRules(code);
  const cart = (Array.isArray(lines) ? lines : [])
    .map((line) => ({
      ...line,
      unitMinor: Math.max(0, Math.round(Number(line.unitMinor) || 0)),
      quantity: Math.max(0, Math.floor(Number(line.quantity) || 0)),
    }))
    .filter((line) => line.quantity > 0);

  const starts = at(rules?.startsAt);
  if (starts != null && now < starts) return refuse("not_started");
  const expires = at(code?.expiresAt);
  if (expires != null && now >= expires) return refuse("expired");
  if (options.checkUsage !== false && code?.usageLimit != null && Number(code.usedCount ?? 0) >= Number(code.usageLimit)) {
    return refuse("used_up");
  }
  if (rules?.perBuyerLimit != null && options.buyerUses != null && Number(options.buyerUses) >= rules.perBuyerLimit) {
    return refuse("buyer_limit");
  }

  const total = cart.reduce((sum, line) => sum + line.unitMinor * line.quantity, 0);
  if (rules?.minCart && total < minor(rules.minCart, unit)) {
    const vars = { amount: options.currency ? formatMoney(rules.minCart, options.currency) : String(rules.minCart) };
    return refuse("min_cart", vars);
  }

  const flags = cart.map((line) => eligible(rules, line));
  if (!flags.some(Boolean)) return refuse("no_eligible_items");

  if (rules?.amountOff != null) {
    const eligibleTotal = cart.reduce((sum, line, index) => sum + (flags[index] ? line.unitMinor * line.quantity : 0), 0);
    const discountMinor = Math.min(minor(rules.amountOff, unit), eligibleTotal);
    // Each eligible line takes its share of the discount, floored; the minor units left go one each to the lines
    // with the largest remainders (ties to the earlier line), so the shares add up to the discount exactly.
    const shares = cart.map((line, index) => {
      if (!flags[index] || eligibleTotal === 0) return { index, share: 0, rest: 0 };
      const exact = (discountMinor * line.unitMinor * line.quantity) / eligibleTotal;
      const share = Math.floor(exact);
      return { index, share, rest: exact - share };
    });
    let left = discountMinor - shares.reduce((sum, part) => sum + part.share, 0);
    for (const part of [...shares].sort((a, b) => b.rest - a.rest || a.index - b.index)) {
      if (left <= 0) break;
      if (part.rest <= 0) continue;
      part.share += 1;
      left -= 1;
    }
    const out = [];
    cart.forEach((line, index) => {
      const share = shares[index].share;
      if (!share) {
        out.push({ key: line.key, unitMinor: line.unitMinor, quantity: line.quantity });
        return;
      }
      for (const part of spreadOverLine(line.unitMinor, line.quantity, share)) out.push({ key: line.key, ...part });
    });
    return { ok: true, lines: out, discountMinor };
  }

  const percent = Math.min(100, Math.max(0, Number(code?.discountPercent) || 0));
  let discountMinor = 0;
  const out = cart.map((line, index) => {
    if (!flags[index] || !percent) return { key: line.key, unitMinor: line.unitMinor, quantity: line.quantity };
    // Per unit, the way checkout has always rounded a percent code.
    const unitMinor = Math.max(0, Math.round(line.unitMinor * (1 - percent / 100)));
    discountMinor += (line.unitMinor - unitMinor) * line.quantity;
    return { key: line.key, unitMinor, quantity: line.quantity };
  });
  return { ok: true, lines: out, discountMinor };
}

/**
 * How many times a buyer has used a code: orders with it under the same in-game nickname (case-insensitive),
 * not refunded. db is the Prisma client or a transaction.
 */
export async function buyerUses(db, codeId, nickname) {
  const name = typeof nickname === "string" ? nickname.trim() : "";
  if (!codeId || !name) return 0;
  return db.order.count({
    where: { promoCodeId: codeId, nickname: { equals: name, mode: "insensitive" }, refundedAt: null },
  });
}
