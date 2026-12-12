import { normaliseCommand } from "@/lib/product-commands";

export const PRODUCT_LIMITS = { name: 80, action: 1000, commands: 20, icon: 2048, priceMin: 0.01, priceMax: 100000 };

const CONTROL = /[\u0000-\u001f\u007f]/;

export const PRODUCT_MESSAGES = {
  name: "Give the product a name",
  nameLength: `Keep the product name to ${PRODUCT_LIMITS.name} characters`,
  action: `Keep the commands to ${PRODUCT_LIMITS.action} characters in total`,
  actionCount: `Use at most ${PRODUCT_LIMITS.commands} commands`,
  actionCharacters: "Remove tabs and other special characters from the commands",
  icon: "The image link is not valid",
  price: `Enter a price between ${PRODUCT_LIMITS.priceMin} and ${PRODUCT_LIMITS.priceMax}`,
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

export function checkProductPrice(value) {
  if (value === null || value === undefined || (typeof value === "string" && !value.trim()) || typeof value === "boolean") return { error: PRODUCT_MESSAGES.price };
  const price = Number(value);
  if (!Number.isFinite(price)) return { error: PRODUCT_MESSAGES.price };
  const rounded = Math.round(price * 100) / 100;
  if (rounded < PRODUCT_LIMITS.priceMin || rounded > PRODUCT_LIMITS.priceMax) return { error: PRODUCT_MESSAGES.price };
  return { value: rounded };
}
