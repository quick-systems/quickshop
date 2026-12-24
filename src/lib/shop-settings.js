import { minorUnitFactor } from "@/lib/currencies";
import { msg } from "@/lib/msg";

export const MAX_SHOPS_BASIC = 10;
export const MAX_SHOP_NAME = 64;
export const MAX_NETWORK_ADDRESS = 100;

export function cleanShopName(value) {
  if (typeof value !== "string") return { error: msg("Give the shop a name") };
  const name = value.trim().replace(/\s+/g, " ");
  if (!name) return { error: msg("Give the shop a name") };
  if (name.length > MAX_SHOP_NAME) return { error: `Shop names can be up to ${MAX_SHOP_NAME} characters` };
  return { name };
}

export function settingsSnapshot(shop) {
  return {
    name: String(shop?.name ?? ""),
    logo: String(shop?.logo ?? ""),
    currency: String(shop?.currency ?? "PLN"),
    locale: String(shop?.locale ?? "en"),
    networkIp: String(shop?.networkIp ?? ""),
  };
}

export function changedSettings(saved, draft) {
  const before = settingsSnapshot(saved);
  const after = settingsSnapshot(draft);
  const changed = [];
  if (before.name.trim() !== after.name.trim()) changed.push("name");
  if (before.logo !== after.logo) changed.push("logo");
  if (before.currency !== after.currency) changed.push("currency");
  if (before.locale !== after.locale) changed.push("locale");
  if (before.networkIp.trim() !== after.networkIp.trim()) changed.push("networkIp");
  return changed;
}

export function validateSettings(draft) {
  const errors = {};
  const name = cleanShopName(draft?.name);
  if (name.error) errors.name = name.error;
  if (String(draft?.networkIp ?? "").trim().length > MAX_NETWORK_ADDRESS) {
    errors.networkIp = `Use up to ${MAX_NETWORK_ADDRESS} characters`;
  }
  return errors;
}

/** Turns an amount into the new currency in its whole minor units, and never into nothing. */
const converter = (rate, currency) => {
  const unit = minorUnitFactor(currency);
  return (value) => Math.max(1, Math.round(Number(value) * rate * unit)) / unit;
};

const isAmount = (value) => value !== null && value !== undefined && value !== "" && Number(value) > 0;

/** The config of a product with its option prices and fixed sale price converted, or null when it holds neither. */
function convertConfig(config, price, rate, currency) {
  const convert = converter(rate, currency);
  const variants = Array.isArray(config?.variants) ? config.variants : [];
  const salePrice = config?.sale?.price;
  if (!variants.length && !isAmount(salePrice)) return null;
  const next = { ...config };
  if (variants.length) {
    next.variants = variants.map((variant) => {
      if (!isAmount(variant?.price)) return variant;
      const { compareAtPrice, ...rest } = variant;
      const now = convert(variant.price);
      const was = isAmount(compareAtPrice) ? convert(compareAtPrice) : 0;
      return { ...rest, price: now, ...(was > now ? { compareAtPrice: was } : {}) };
    });
  }
  if (isAmount(salePrice)) {
    // Rounding must not lift the sale price to the price itself.
    const unit = minorUnitFactor(currency);
    const below = Math.max(1, Math.round(price * unit) - 1) / unit;
    next.sale = { ...config.sale, price: Math.min(convert(salePrice), below) };
  }
  return next;
}

/** Every price of a product in the new currency: its own, the original one, its options and a fixed sale price. */
export function convertProductPrices(product, rate, currency) {
  const convert = converter(rate, currency);
  const price = convert(product?.price);
  const was = isAmount(product?.compareAtPrice) ? convert(product.compareAtPrice) : 0;
  const config = convertConfig(product?.config, price, rate, currency);
  return { price, compareAtPrice: was > price ? was : null, ...(config ? { config } : {}) };
}

/** The rules of a discount code with the amount off and the minimum cart converted, or null when it has neither. */
export function convertCodeRules(rules, rate, currency) {
  const convert = converter(rate, currency);
  const money = ["amountOff", "minCart"].filter((key) => isAmount(rules?.[key]));
  if (!money.length) return null;
  return { ...rules, ...Object.fromEntries(money.map((key) => [key, convert(rules[key])])) };
}

/** The store widgets with the monthly goal converted, or null when there is no goal amount. */
export function convertGoal(storefront, rate, currency) {
  if (!isAmount(storefront?.goal?.target)) return null;
  return { ...storefront, goal: { ...storefront.goal, target: converter(rate, currency)(storefront.goal.target) } };
}
