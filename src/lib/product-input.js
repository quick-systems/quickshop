export const PRODUCT_LIMITS = { name: 80, action: 1000, icon: 2048, priceMin: 0.01, priceMax: 100000 };

const CONTROL = /[\u0000-\u001f\u007f]/;

export const PRODUCT_MESSAGES = {
  name: "Give the product a name",
  nameLength: `Keep the product name to ${PRODUCT_LIMITS.name} characters`,
  action: `Keep the command to ${PRODUCT_LIMITS.action} characters on one line`,
  icon: "The image link is not valid",
  price: `Enter a price between ${PRODUCT_LIMITS.priceMin} and ${PRODUCT_LIMITS.priceMax}`,
};

export function checkProductName(value) {
  if (typeof value !== "string" || !value.trim()) return { error: PRODUCT_MESSAGES.name };
  const name = value.trim();
  if (name.length > PRODUCT_LIMITS.name || CONTROL.test(name)) return { error: PRODUCT_MESSAGES.nameLength };
  return { value: name };
}

export function checkProductAction(value) {
  if (value === null || value === undefined || value === "") return { value: null };
  if (typeof value !== "string") return { error: PRODUCT_MESSAGES.action };
  const action = value.trim();
  if (action.length > PRODUCT_LIMITS.action || CONTROL.test(action)) return { error: PRODUCT_MESSAGES.action };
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
