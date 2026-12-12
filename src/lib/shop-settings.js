import { minorUnitFactor } from "@/lib/currencies";

export const MAX_SHOPS_BASIC = 10;
export const MAX_SHOP_NAME = 64;
export const MAX_NETWORK_ADDRESS = 100;

export function cleanShopName(value) {
  if (typeof value !== "string") return { error: "Give the shop a name" };
  const name = value.trim().replace(/\s+/g, " ");
  if (!name) return { error: "Give the shop a name" };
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

/**
 * A product's prices after the shop switches currency: both converted at the
 * same rate and rounded to the new currency's smallest unit (whole yen for JPY).
 * The price never rounds down to nothing, and an original price that no longer
 * sits above it is dropped rather than shown as a sale that is not one.
 */
export function convertProductPrices(product, rate, currency) {
  const unit = minorUnitFactor(currency);
  const convert = (value) => Math.round(Number(value) * rate * unit) / unit;
  const price = Math.max(1 / unit, convert(product?.price));
  const was = product?.compareAtPrice == null ? null : convert(product.compareAtPrice);
  return { price, compareAtPrice: was !== null && was > price ? was : null };
}
