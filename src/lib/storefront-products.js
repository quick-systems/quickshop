import { formatMoney } from "@/lib/currencies";
import { BADGES, activeSale, bundleParts, minPerOrder, productConfig, productVariants, unitPrice } from "@/lib/product-config";
import { NEW_FOR_MS, percentOff } from "@/lib/storefront-cart";

export { canAddMore } from "@/lib/storefront-cart";

const money = (value) => Math.round(Number(value) * 100) / 100;

/**
 * What a buyer's browser gets for one product. Prices come from unitPrice(), the function checkout charges with, so
 * the price shown is the price paid. Commands (the product's and every option's), stock beyond the count left and
 * bundle ids never leave the server; a bundle shows only the names of what it includes.
 * names maps product ids to names, for bundle parts that are not on sale on their own.
 */
export function storefrontProduct(product, currency, { now = new Date(), names = null } = {}) {
  const config = productConfig(product);
  const label = (value) => formatMoney(value, currency);

  const variants = productVariants(product).map((variant) => {
    const { price, listPrice } = unitPrice(product, variant, now);
    return {
      id: variant.id,
      name: String(variant.name ?? ""),
      price: money(price),
      priceLabel: label(price),
      compareAtLabel: listPrice != null ? label(listPrice) : null,
      percentOff: percentOff(listPrice, price),
    };
  });

  // A product with options shows its cheapest option on the card until the buyer picks one.
  const base = unitPrice(product, null, now);
  const cheapest = variants.length ? variants.reduce((low, variant) => (variant.price < low.price ? variant : low)) : null;
  const price = cheapest ? cheapest.price : money(base.price);
  const listPrice = cheapest ? null : base.listPrice;
  const limit = Number(product.maxPerOrder);
  const stock = product.stock == null ? null : Number(product.stock);
  const sale = activeSale(product, now);
  const created = product.createdAt ? new Date(product.createdAt) : null;
  const createdAt = created && Number.isFinite(created.getTime()) ? created.toISOString() : null;

  const includes = bundleParts(product)
    .map((part) => ({ name: names?.get?.(part.productId) ?? null, quantity: Number.isInteger(part.quantity) && part.quantity > 0 ? part.quantity : 1 }))
    .filter((part) => part.name);

  return {
    id: product.id,
    name: product.name,
    icon: product.icon,
    categoryId: product.categoryId,
    price,
    priceLabel: cheapest ? cheapest.priceLabel : label(price),
    description: typeof product.description === "string" && product.description.trim() ? product.description.trim() : null,
    compareAtLabel: cheapest ? cheapest.compareAtLabel : listPrice != null ? label(listPrice) : null,
    percentOff: cheapest ? cheapest.percentOff : percentOff(listPrice, price),
    maxPerOrder: Number.isInteger(limit) && limit > 0 ? limit : null,
    minPerOrder: minPerOrder(product),
    variantLabel: variants.length && typeof config.variantLabel === "string" && config.variantLabel.trim() ? config.variantLabel.trim() : null,
    variants,
    fromPrice: variants.length > 1 && variants.some((variant) => variant.price !== price),
    stockLeft: Number.isInteger(stock) && stock >= 0 ? stock : null,
    sale: sale ? { percent: sale.percent ?? null, price: sale.price ?? null, endsAt: sale.endsAt ?? null, countdown: Boolean(sale.countdown) } : null,
    badge: BADGES.includes(config.badge) ? config.badge : null,
    badgeText: BADGES.includes(config.badge) && typeof config.badgeText === "string" && config.badgeText.trim() ? config.badgeText.trim() : null,
    featured: config.featured === true,
    isNew: createdAt != null && new Date(now).getTime() - new Date(createdAt).getTime() < NEW_FOR_MS && new Date(createdAt) <= new Date(now),
    createdAt,
    includes,
  };
}

/** Store order: the seller's position first (lower first, none counts as 0), then the order products were added. */
export function storeOrder(products) {
  const position = (product) => {
    const value = Number(productConfig(product).position);
    return Number.isInteger(value) ? value : 0;
  };
  const added = (product) => (product.createdAt ? new Date(product.createdAt).getTime() || 0 : 0);
  return products
    .map((product, index) => ({ product, index }))
    .sort((a, b) => position(a.product) - position(b.product) || added(a.product) - added(b.product) || a.index - b.index)
    .map((item) => item.product);
}
