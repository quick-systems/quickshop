import { revalidateTag, unstable_cache } from "next/cache";

import { prisma } from "@/lib/prisma";
import { isPublished } from "@/lib/product-config";
import { PLAN_FIELDS, planWhere } from "@/lib/plans";
import { customDomainHome, customDomainPlans, customDomainsEnabled, servesCustomDomain, siteUrl } from "@/lib/custom-domain-server";
import { productSlug } from "@/lib/store-seo";

// Which address of a store search engines should index, whether they may index it at all, and the
// store URLs the sitemaps list. A store is reached two ways: on the platform at /shop/<id>, and on
// its own domain once that domain is verified and the owner's plan includes custom domains
// (servesCustomDomain). The proxy resolves a custom domain only from the secret-signed header the
// domain proxy sends (custom-domain-server.js); the Host header never chooses a store.

export const STORES_SITEMAP_TAG = "store-sitemaps";
export const STORES_PER_SITEMAP = 200;
// A store in the platform's store sitemaps lists at most this many products, so one file stays
// under the 50,000 URL limit (200 stores x 201 URLs). Its own sitemap lists up to the larger limit.
export const PRODUCTS_PER_STORE_IN_INDEX = 200;
export const PRODUCTS_PER_STORE_SITEMAP = 5000;
const REVALIDATE_SECONDS = 3600;

export const storeTag = (id) => `store-seo:${id}`;

/** Owner fields a store's public state depends on. The Stripe account id is only ever tested, never shown. */
export const STORE_OWNER_FIELDS = Object.freeze({ ...PLAN_FIELDS, deletedAt: true, deletionRequestedAt: true, stripeAccountId: true });

export const STORE_SEO_FIELDS = Object.freeze({
  seoIndexing: true,
  seoTitle: true,
  seoDescription: true,
  preferredDomain: true,
  serverInfo: true,
  showServerDetails: true,
});

/** The store renders for visitors: set up, and its owner's account still exists. */
export function isOpenStore(shop) {
  return Boolean(shop?.onboardingCompleted && shop.owner && !shop.owner.deletedAt);
}

/**
 * Whether search engines may index the store, and if not why: "closed" (not open), "closing" (the
 * owner asked to delete the account, so checkout refuses), "owner" (indexing turned off), "payments"
 * (no Stripe account, so nothing can be bought) or "empty" (no visible product).
 */
export function storeIndexing(shop, visibleProducts) {
  if (!isOpenStore(shop)) return { index: false, reason: "closed" };
  if (shop.owner.deletionRequestedAt) return { index: false, reason: "closing" };
  if (shop.seoIndexing === false) return { index: false, reason: "owner" };
  if (!shop.owner.stripeAccountId) return { index: false, reason: "payments" };
  if (!(Number(visibleProducts) > 0)) return { index: false, reason: "empty" };
  return { index: true, reason: null };
}

/**
 * The store's addresses for this request. serving is where the visitor is (links stay there);
 * canonical is the one address search engines should index: the live custom domain unless the
 * owner prefers the platform address, else /shop/<id>.
 */
export function storeAddresses(shop, headers, env = process.env) {
  const hosted = { origin: siteUrl(env), basePath: `/shop/${shop.id}` };
  const custom = servesCustomDomain(shop, env) ? { origin: `https://${shop.customDomain}`, basePath: "" } : null;
  const servedOnCustom = Boolean(custom && customDomainHome(headers, shop, env));
  return {
    hosted,
    custom,
    servedOnCustom,
    serving: servedOnCustom ? custom : hosted,
    canonical: custom && shop.preferredDomain !== "hosted" ? custom : hosted,
  };
}

/** An absolute store URL: the home page for "", or a path under the store such as /products/<slug>. */
export function storeUrl(address, path = "") {
  return `${address.origin}${address.basePath}${path}` || "/";
}

export function storeHome(address) {
  return address.basePath ? storeUrl(address) : `${address.origin}/`;
}

/** A link inside the store on the address being served: relative, so it never leaves the visitor's domain. */
export function storePath(address, path = "") {
  return `${address.basePath}${path}` || "/";
}

export const productPath = (product) => `/products/${productSlug(product)}`;

export function sameAddress(a, b) {
  return Boolean(a && b && a.origin === b.origin && a.basePath === b.basePath);
}

/** Stores search engines may index (storeIndexing, as a query). */
export function indexableStoreWhere() {
  return {
    onboardingCompleted: true,
    OR: [{ seoIndexing: null }, { seoIndexing: true }],
    owner: { deletedAt: null, deletionRequestedAt: null, stripeAccountId: { not: null } },
    products: { some: { hidden: false } },
  };
}

/** Indexable stores whose canonical address is the platform one: those the platform's store sitemaps list. */
export function hostedCanonicalWhere(env = process.env, now = new Date()) {
  const indexable = indexableStoreWhere();
  if (!customDomainsEnabled(env)) return indexable;
  return {
    AND: [
      indexable,
      {
        NOT: {
          customDomain: { not: null },
          customDomainVerifiedAt: { not: null },
          owner: planWhere(customDomainPlans(env), now),
          OR: [{ preferredDomain: null }, { preferredDomain: { not: "hosted" } }],
        },
      },
    ],
  };
}

const iso = (value) => (value ? new Date(value).toISOString() : null);
const latest = (...dates) => dates.filter(Boolean).sort().pop() ?? null;

// The cache keeps only what the sitemaps need: dates as text, and the owner's state as yes or no.
function cachedOwner(owner) {
  if (!owner) return null;
  return {
    accountType: owner.accountType ?? null,
    grantedPlan: owner.grantedPlan ?? null,
    grantedPlanUntil: iso(owner.grantedPlanUntil),
    deletedAt: Boolean(owner.deletedAt),
    deletionRequestedAt: Boolean(owner.deletionRequestedAt),
    stripeAccountId: Boolean(owner.stripeAccountId),
  };
}

const SITEMAP_PRODUCT_FIELDS = { id: true, name: true, updatedAt: true, hidden: true, config: true };

// Products outside their publish window leave the sitemap like hidden ones. The sitemap is cached for up to an
// hour, so a product that just appeared or ended can show up there or linger that long.
const sitemapProducts = (products) =>
  products.filter((product) => isPublished(product)).map((product) => ({ id: product.id, name: product.name, updatedAt: iso(product.updatedAt) }));

async function readStoreSitemap(id) {
  const shop = await prisma.shop.findUnique({
    where: { id },
    select: {
      id: true,
      onboardingCompleted: true,
      updatedAt: true,
      customDomain: true,
      customDomainVerifiedAt: true,
      seoIndexing: true,
      preferredDomain: true,
      owner: { select: STORE_OWNER_FIELDS },
      products: { where: { hidden: false }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: PRODUCTS_PER_STORE_SITEMAP, select: SITEMAP_PRODUCT_FIELDS },
    },
  });
  if (!shop) return null;
  return {
    ...shop,
    updatedAt: iso(shop.updatedAt),
    customDomainVerifiedAt: iso(shop.customDomainVerifiedAt),
    owner: cachedOwner(shop.owner),
    products: sitemapProducts(shop.products),
  };
}

/** One store's sitemap data, cached until the store or its products change (forgetStoreSeo) or an hour passes. */
export function storeSitemapData(id) {
  if (typeof id !== "string" || !id || id.length > 64) return Promise.resolve(null);
  return unstable_cache(() => readStoreSitemap(id), ["store-sitemap-v1", id], {
    tags: [storeTag(id), STORES_SITEMAP_TAG],
    revalidate: REVALIDATE_SECONDS,
  })();
}

/** The URLs one store's own sitemap lists for this request: only canonical ones, on the host being served. */
export function storeSitemapEntries(store, headers, env = process.env) {
  if (!isOpenStore(store)) return null;
  const address = storeAddresses(store, headers, env);
  if (!storeIndexing(store, store.products.length).index || !sameAddress(address.serving, address.canonical)) return [];
  return storeEntries(store, address.canonical);
}

function storeEntries(store, address) {
  const productDates = store.products.map((product) => product.updatedAt);
  return [
    { url: storeHome(address), lastModified: latest(store.updatedAt, ...productDates), changeFrequency: "daily", priority: 1 },
    ...store.products.map((product) => ({
      url: storeUrl(address, productPath(product)),
      lastModified: product.updatedAt,
      changeFrequency: "weekly",
      priority: 0.8,
    })),
  ];
}

async function readHostedStoreCount(env) {
  return prisma.shop.count({ where: hostedCanonicalWhere(env) });
}

async function readHostedStorePage(page, env) {
  const rows = await prisma.shop.findMany({
    where: hostedCanonicalWhere(env),
    orderBy: { id: "asc" },
    skip: page * STORES_PER_SITEMAP,
    take: STORES_PER_SITEMAP,
    select: {
      id: true,
      onboardingCompleted: true,
      updatedAt: true,
      customDomain: true,
      customDomainVerifiedAt: true,
      seoIndexing: true,
      preferredDomain: true,
      owner: { select: STORE_OWNER_FIELDS },
      products: { where: { hidden: false }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: PRODUCTS_PER_STORE_IN_INDEX, select: SITEMAP_PRODUCT_FIELDS },
    },
  });
  const entries = [];
  for (const row of rows) {
    const store = {
      ...row,
      updatedAt: iso(row.updatedAt),
      owner: cachedOwner(row.owner),
      products: sitemapProducts(row.products),
    };
    // The query already picked these; the same checks the pages use run again so the two never disagree.
    const address = storeAddresses(store, null, env);
    if (!storeIndexing(store, store.products.length).index || !sameAddress(address.canonical, address.hosted)) continue;
    entries.push(...storeEntries(store, address.hosted));
  }
  return entries;
}

export function hostedStoreSitemapCount(env = process.env) {
  return unstable_cache(() => readHostedStoreCount(env).then((count) => Math.ceil(count / STORES_PER_SITEMAP)), ["store-sitemap-count-v1"], {
    tags: [STORES_SITEMAP_TAG],
    revalidate: REVALIDATE_SECONDS,
  })();
}

export function hostedStoreSitemapPage(page, env = process.env) {
  return unstable_cache(() => readHostedStorePage(page, env), ["store-sitemap-page-v1", String(page)], {
    tags: [STORES_SITEMAP_TAG],
    revalidate: REVALIDATE_SECONDS,
  })();
}

/**
 * A store or its products changed: its sitemap and the platform's store sitemaps are read again on
 * the next request. Pages themselves are rendered per request and need nothing.
 */
export function forgetStoreSeo(shopId) {
  try {
    if (typeof shopId === "string" && shopId) revalidateTag(storeTag(shopId), { expire: 0 });
    revalidateTag(STORES_SITEMAP_TAG, { expire: 0 });
    return true;
  } catch {
    return false;
  }
}
