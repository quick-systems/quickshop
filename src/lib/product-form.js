// The product editor's form fields for products.config and products.stock, and the way back. Dates are typed
// in the seller's browser time (datetime-local) and stored as UTC instants, so every buyer sees the sale start at
// the same moment wherever they are.
import { productConfig } from "@/lib/product-config";

export const EXTRA_DEFAULTS = Object.freeze({
  variantLabel: "",
  variants: [],
  bundle: [],
  minPerOrder: "",
  stock: "",
  saleOn: false,
  saleMode: "percent",
  salePercent: "",
  salePrice: "",
  saleStart: "",
  saleEnd: "",
  countdown: false,
  publishAt: "",
  unpublishAt: "",
  badge: "",
  badgeText: "",
  featured: false,
  position: "",
});

const pad = (value) => String(value).padStart(2, "0");

/** An instant as the value of a datetime-local input, in the browser's own time zone. Empty for none. */
export function localInput(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** A datetime-local value (browser time) as a UTC ISO instant, or null when empty or not a date. */
export function fromLocalInput(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  const date = new Date(value.trim());
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

const text = (value) => (value === null || value === undefined ? "" : String(value));

let rowSeq = 0;
/** A stable React key for a row that has no saved id yet. */
export const rowKey = () => `row_${++rowSeq}`;

/** The editor fields of a product row (or of a product being duplicated). */
export function extrasFromProduct(product) {
  const config = productConfig(product);
  const sale = config.sale && typeof config.sale === "object" ? config.sale : null;
  return {
    ...EXTRA_DEFAULTS,
    variantLabel: text(config.variantLabel),
    variants: Array.isArray(config.variants)
      ? config.variants.map((variant) => ({
          key: variant.id || rowKey(),
          id: variant.id ?? null,
          name: text(variant.name),
          price: text(variant.price),
          compareAtPrice: text(variant.compareAtPrice),
          commands: text(variant.commands),
        }))
      : [],
    bundle: Array.isArray(config.bundle) ? config.bundle.map((part) => ({ productId: part.productId, quantity: text(part.quantity || 1) })) : [],
    minPerOrder: text(config.minPerOrder),
    stock: text(product?.stock),
    saleOn: Boolean(sale),
    saleMode: sale?.price != null ? "price" : "percent",
    salePercent: text(sale?.percent),
    salePrice: text(sale?.price),
    saleStart: localInput(sale?.startsAt),
    saleEnd: localInput(sale?.endsAt),
    countdown: sale?.countdown === true,
    publishAt: localInput(config.publishAt),
    unpublishAt: localInput(config.unpublishAt),
    badge: text(config.badge),
    badgeText: text(config.badgeText),
    featured: config.featured === true,
    position: text(config.position),
  };
}

const blank = (value) => value === null || value === undefined || String(value).trim() === "";

/** The config the API takes from the editor fields. The server checks it again with parseProductConfig. */
export function configFromForm(form) {
  const config = {};
  const variants = (form.variants ?? []).filter((row) => !blank(row.name) || !blank(row.price) || !blank(row.commands));
  if (variants.length) {
    if (!blank(form.variantLabel)) config.variantLabel = String(form.variantLabel).trim();
    config.variants = variants.map((row) => ({
      ...(row.id ? { id: row.id } : {}),
      name: String(row.name ?? "").trim(),
      price: row.price,
      ...(blank(row.compareAtPrice) ? {} : { compareAtPrice: row.compareAtPrice }),
      ...(blank(row.commands) ? {} : { commands: row.commands }),
    }));
  }
  const bundle = (form.bundle ?? []).filter((part) => part.productId);
  if (bundle.length) config.bundle = bundle.map((part) => ({ productId: part.productId, quantity: blank(part.quantity) ? 1 : Number(part.quantity) }));
  if (!blank(form.minPerOrder)) config.minPerOrder = form.minPerOrder;
  if (form.saleOn) {
    config.sale = {
      ...(form.saleMode === "price" ? { price: form.salePrice } : { percent: blank(form.salePercent) ? "" : Number(form.salePercent) }),
      ...(fromLocalInput(form.saleStart) ? { startsAt: fromLocalInput(form.saleStart) } : {}),
      ...(fromLocalInput(form.saleEnd) ? { endsAt: fromLocalInput(form.saleEnd) } : {}),
      ...(form.countdown && fromLocalInput(form.saleEnd) ? { countdown: true } : {}),
    };
  }
  if (fromLocalInput(form.publishAt)) config.publishAt = fromLocalInput(form.publishAt);
  if (fromLocalInput(form.unpublishAt)) config.unpublishAt = fromLocalInput(form.unpublishAt);
  if (!blank(form.badge)) {
    config.badge = form.badge;
    if (!blank(form.badgeText)) config.badgeText = String(form.badgeText).trim();
  }
  if (form.featured) config.featured = true;
  if (!blank(form.position)) config.position = form.position;
  return Object.keys(config).length ? config : null;
}

/** Whether a datetime-local field holds something that is not a date (the browser normally prevents it). */
export const badLocalInput = (value) => !blank(value) && fromLocalInput(value) == null;
