// Server checks shared by the product write routes (create, edit, bulk): team role, the plan's paid product
// settings, bundle parts and the visible-product limit. The browser's checks are only a convenience.
import { msg } from "@/lib/msg";
import { prisma } from "@/lib/prisma";
import { activeProductCount, featureCheck, limitCheck } from "@/lib/entitlements";
import { bundleParts, paidChanges, parseProductConfig, parseStock } from "@/lib/product-config";
import { productPriceLimits } from "@/lib/product-input";
import { ROLE_DENIED, shopForCapability } from "@/lib/shop-roles";

export const BUNDLE_MESSAGES = {
  unknown: msg("Pick bundle products from this store"),
  nested: msg("A bundle cannot contain another bundle"),
  isPart: msg("This product is part of a bundle, so it cannot be a bundle itself"),
  inBundle: msg("This product is part of a bundle. Remove it from the bundle first."),
};

/** A bundle rule broken by a save that raced another one; the route answers it like checkBundle's message. */
export class BundleError extends Error {
  constructor(message, vars) {
    super(typeof message === "string" ? message : String(message));
    this.bundleMessage = message;
    this.vars = vars;
  }
}

// One lock per store for every write that can change what is in a bundle or what a bundle points at, so two saves
// cannot make a bundle of each other and a delete cannot pull a part out from under a bundle being saved.
export async function lockBundles(tx, shopId) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quickshop:bundles:${shopId}`}))`;
}

/** checkBundle again inside the transaction, under the store's bundle lock. Throws BundleError. */
export async function guardBundle(tx, shopId, productId, config) {
  await lockBundles(tx, shopId);
  const error = await checkBundle(shopId, productId, config, tx);
  if (error) throw new BundleError(error);
}

/**
 * Refuses to delete products that another product's bundle still delivers, under the bundle lock, so a bundle never
 * keeps selling a part that is gone. Throws BundleError naming the first such part and bundle.
 */
export async function guardBundleParts(tx, shopId, ids) {
  await lockBundles(tx, shopId);
  const gone = new Set(ids);
  const rows = await tx.product.findMany({ where: { shopId }, select: { id: true, name: true, config: true } });
  const names = new Map(rows.map((row) => [row.id, row.name]));
  for (const row of rows) {
    if (gone.has(row.id)) continue;
    const part = bundleParts(row).find((entry) => gone.has(entry.productId));
    if (part) throw new BundleError(BUNDLE_MESSAGES.inBundle, { product: names.get(part.productId) ?? "", bundle: row.name });
  }
}

/**
 * The store when the caller may change its catalog: { shop } or { status, message } (404 when the store is not
 * theirs, 403 when their team role does not allow catalog changes).
 */
export async function catalogShop(shopId, userId, select) {
  const access = await shopForCapability(shopId, userId, "catalog", select);
  if (!access.shop) return { status: 404, message: "Unknown shop" };
  if (access.denied) return { status: 403, message: ROLE_DENIED };
  return { shop: access.shop, role: access.role };
}

/**
 * Checks config and stock from the editor against the product's price and limits. Returns { config, stock } or
 * { error }. undefined input leaves that part as stored (given as before).
 */
export function checkProductExtras(body, { currency, price, maxPerOrder, productId = null, before = {} }) {
  let config = before.config ?? null;
  if (body?.config !== undefined) {
    const parsed = parseProductConfig(body.config, { prices: productPriceLimits(currency), price, productId, maxPerOrder });
    if (parsed.error) return { error: parsed.error };
    config = parsed.value;
  }
  let stock = before.stock ?? null;
  if (body?.stock !== undefined) {
    const parsed = parseStock(body.stock);
    if (parsed.error) return { error: parsed.error };
    stock = parsed.value;
  }
  return { config, stock };
}

/** The plan denial for a save that adds or changes a paid part, or null. Removing paid parts is always allowed. */
export function paidDenial(owner, before, after) {
  for (const feature of paidChanges(before.config, after.config, before.stock ?? null, after.stock ?? null)) {
    const denial = featureCheck(owner, feature);
    if (denial) return denial;
  }
  return null;
}

/**
 * Bundle parts must be other products of the same store and plain products (no bundle in a bundle). A product
 * that is itself part of another bundle cannot become a bundle. Returns an error message or null.
 */
export async function checkBundle(shopId, productId, config, db = prisma) {
  const parts = bundleParts({ config });
  if (!parts.length) return null;
  const rows = await db.product.findMany({ where: { shopId }, select: { id: true, config: true } });
  const byId = new Map(rows.map((row) => [row.id, row]));
  for (const part of parts) {
    const row = byId.get(part.productId);
    if (!row || row.id === productId) return BUNDLE_MESSAGES.unknown;
    if (bundleParts(row).length) return BUNDLE_MESSAGES.nested;
  }
  if (productId && rows.some((row) => row.id !== productId && bundleParts(row).some((part) => part.productId === productId))) {
    return BUNDLE_MESSAGES.isPart;
  }
  return null;
}

/**
 * Runs write(tx) when adding visible more products still fits the owner's plan. A per-store advisory lock
 * serialises these writes, so two parallel saves cannot both take the last free place. Products already visible
 * stay visible after a downgrade: the limit only stops adding more. Returns { denial } or { value }.
 */
// adding may be a function of the transaction: it then runs after the lock, so a count of products that are hidden
// now cannot go stale between reading it and writing (another request could hide or show them meanwhile).
export async function withVisibleRoom(shopId, owner, adding, write, db = prisma) {
  return db.$transaction(async (tx) => {
    const counted = typeof adding === "function";
    if (counted) await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quickshop:visible-products:${shopId}`}))`;
    if (counted) adding = await adding(tx);
    if (adding > 0) {
      if (!counted) await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quickshop:visible-products:${shopId}`}))`;
      const count = await activeProductCount(shopId, tx);
      const denial = limitCheck(owner, "activeProductsPerShop", count + adding - 1);
      if (denial) return { denial: { ...denial, current: count } };
    }
    return { value: await write(tx) };
  });
}
