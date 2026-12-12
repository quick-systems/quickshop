import { formatMoney } from "@/lib/currencies";

export function storefrontProduct(product, currency) {
  const price = Number(product.price);
  const compareAt = product.compareAtPrice == null ? null : Number(product.compareAtPrice);
  const onSale = compareAt !== null && Number.isFinite(compareAt) && compareAt > price;
  const limit = Number(product.maxPerOrder);
  return {
    id: product.id,
    name: product.name,
    icon: product.icon,
    categoryId: product.categoryId,
    price,
    priceLabel: formatMoney(price, currency),
    description: typeof product.description === "string" && product.description.trim() ? product.description.trim() : null,
    compareAtLabel: onSale ? formatMoney(compareAt, currency) : null,
    maxPerOrder: Number.isInteger(limit) && limit > 0 ? limit : null,
  };
}

export function canAddMore(product, quantity) {
  return !product?.maxPerOrder || (quantity || 0) < product.maxPerOrder;
}
