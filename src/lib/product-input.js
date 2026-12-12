import { priceRange } from "@/lib/currencies";
import { normaliseCommand } from "@/lib/product-commands";

export const PRODUCT_LIMITS = { name: 80, action: 1000, commands: 20, icon: 2048, priceMin: 0.01, priceMax: 100000, description: 500, maxPerOrder: 64 };

const CONTROL = /[\u0000-\u001f\u007f]/;
const CONTROL_EXCEPT_NEWLINE = /[\u0000-\u0009\u000b-\u001f\u007f]/;

export const PRODUCT_MESSAGES = {
  name: "Give the product a name",
  nameLength: `Keep the product name to ${PRODUCT_LIMITS.name} characters`,
  action: `Keep the commands to ${PRODUCT_LIMITS.action} characters in total`,
  actionCount: `Use at most ${PRODUCT_LIMITS.commands} commands`,
  actionCharacters: "Remove tabs and other special characters from the commands",
  icon: "The image link is not valid",
  price: `Enter a price between ${PRODUCT_LIMITS.priceMin} and ${PRODUCT_LIMITS.priceMax}`,
  description: `Keep the description to ${PRODUCT_LIMITS.description} characters`,
  compareAtPrice: "The original price has to be higher than the price",
  compareAtRange: `Enter an original price up to ${PRODUCT_LIMITS.priceMax}, or leave it empty`,
  hidden: "Visibility has to be on or off",
  maxPerOrder: `Enter a limit from 1 to ${PRODUCT_LIMITS.maxPerOrder}, or leave it empty`,
};

export function checkProductName(value) {
  if (typeof value !== "string" || !value.trim()) return { error: PRODUCT_MESSAGES.name };
  const name = value.trim();
  if (name.length > PRODUCT_LIMITS.name || CONTROL.test(name)) return { error: PRODUCT_MESSAGES.nameLength };
  return { value: name };
}

// Commands come one per line, or as an array of lines. Each is stored trimmed
// and without a leading slash, blank lines dropped, joined with "\n".
export function checkProductAction(value) {
  if (value === null || value === undefined || value === "") return { value: null };
  let lines;
  if (typeof value === "string") {
    if (value.length > PRODUCT_LIMITS.action * 4) return { error: PRODUCT_MESSAGES.action };
    lines = value.split(/\r\n|\r|\n/);
  } else if (Array.isArray(value) && value.length <= PRODUCT_LIMITS.commands * 4 && value.every((line) => typeof line === "string")) {
    lines = value;
  } else {
    return { error: PRODUCT_MESSAGES.action };
  }
  const commands = [];
  for (const line of lines) {
    const command = normaliseCommand(line);
    if (!command) continue;
    if (CONTROL.test(command)) return { error: PRODUCT_MESSAGES.actionCharacters };
    commands.push(command);
  }
  if (commands.length > PRODUCT_LIMITS.commands) return { error: PRODUCT_MESSAGES.actionCount };
  const action = commands.join("\n");
  if (action.length > PRODUCT_LIMITS.action) return { error: PRODUCT_MESSAGES.action };
  return { value: action || null };
}

export function checkProductIcon(value) {
  if (value === null || value === undefined || value === "") return { value: null };
  if (typeof value !== "string") return { error: PRODUCT_MESSAGES.icon };
  const icon = value.trim();
  if (icon.length > PRODUCT_LIMITS.icon || CONTROL.test(icon)) return { error: PRODUCT_MESSAGES.icon };
  return { value: icon || null };
}

/**
 * The price range of one product. Without a currency it is the long standing
 * 0.01 to 100000; with one it follows the currency: whole units for JPY, and a
 * maximum of about 100,000 US dollars (see MAXIMUM_PRICE).
 */
export function productPriceLimits(currency) {
  if (!currency) return { min: PRODUCT_LIMITS.priceMin, max: PRODUCT_LIMITS.priceMax, step: 0.01 };
  const range = priceRange(currency);
  return { min: Math.max(PRODUCT_LIMITS.priceMin, range.min), max: range.max, step: range.min };
}

export function priceMessage(currency) {
  if (!currency) return PRODUCT_MESSAGES.price;
  const { min, max } = productPriceLimits(currency);
  return `Enter a price between ${min} and ${max}`;
}

function roundTo(amount, step) {
  return step >= 1 ? Math.round(amount) : Math.round(amount * 100) / 100;
}

export function checkProductPrice(value, currency) {
  const message = priceMessage(currency);
  if (value === null || value === undefined || (typeof value === "string" && !value.trim()) || typeof value === "boolean") return { error: message };
  const price = Number(value);
  if (!Number.isFinite(price)) return { error: message };
  const { min, max, step } = productPriceLimits(currency);
  const rounded = roundTo(price, step);
  if (rounded < min || rounded > max) return { error: message };
  return { value: rounded };
}

export function checkProductDescription(value) {
  if (value === null || value === undefined || value === "") return { value: null };
  if (typeof value !== "string") return { error: PRODUCT_MESSAGES.description };
  const description = value
    .replace(/\t/g, " ")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (description.length > PRODUCT_LIMITS.description || CONTROL_EXCEPT_NEWLINE.test(description)) return { error: PRODUCT_MESSAGES.description };
  return { value: description || null };
}

/** The crossed out "was" price. Empty clears it; it must stay above the price it sits next to. */
export function checkCompareAtPrice(value, price, currency) {
  if (value === null || value === undefined || value === "" || (typeof value === "string" && !value.trim())) return { value: null };
  const { min, max, step } = productPriceLimits(currency);
  const range = currency ? `Enter an original price up to ${max}, or leave it empty` : PRODUCT_MESSAGES.compareAtRange;
  if (typeof value === "boolean") return { error: range };
  const amount = Number(value);
  if (!Number.isFinite(amount)) return { error: range };
  const rounded = roundTo(amount, step);
  if (rounded < min || rounded > max) return { error: range };
  if (price !== undefined && price !== null && rounded <= Number(price)) return { error: PRODUCT_MESSAGES.compareAtPrice };
  return { value: rounded };
}

export function checkProductHidden(value) {
  if (typeof value !== "boolean") return { error: PRODUCT_MESSAGES.hidden };
  return { value };
}

export function checkMaxPerOrder(value) {
  if (value === null || value === undefined || value === "" || (typeof value === "string" && !value.trim())) return { value: null };
  if (typeof value === "boolean") return { error: PRODUCT_MESSAGES.maxPerOrder };
  const limit = Number(value);
  if (!Number.isInteger(limit) || limit < 1 || limit > PRODUCT_LIMITS.maxPerOrder) return { error: PRODUCT_MESSAGES.maxPerOrder };
  return { value: limit };
}
