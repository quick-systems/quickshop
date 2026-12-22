import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";

import { storefrontLook } from "@/lib/storefront-look";
import { applyAppearance } from "@/lib/shop-appearance";
import { loadStorefront } from "@/lib/storefront-data";
import { storefrontHead, storefrontProductHead } from "@/lib/storefront-head";
import { renderStorefront } from "@/components/storefront/StorefrontView";
import { siteUrl } from "@/lib/custom-domain-server";
import { productMetadata, productStructuredData } from "@/lib/store-metadata";
import { isOpenStore, productPath, storeAddresses, storePath } from "@/lib/store-seo-server";
import { jsonLd, productIdsFromSlug, productSlug } from "@/lib/store-seo";
import { loadStoreWidgets, storeFavicon } from "@/lib/store-widgets-server";

export const dynamic = "force-dynamic";

const RELATED = 4;

// /shop/<id>/products/<name>-<id> on the platform, /products/<name>-<id> on a custom domain (the proxy
// rewrites it here). Only a visible product of this store is found; a hidden or deleted one is a 404.
export async function generateMetadata({ params }) {
  const { id, slug } = await params;
  const [shop, product, favicon] = await Promise.all([storefrontHead(id), storefrontProductHead(id, slug), storeFavicon(id)]);
  const metadata = productMetadata({ shop, product, headers: await headers() });
  return favicon && product && isOpenStore(shop) ? { ...metadata, icons: { icon: favicon, apple: favicon } } : metadata;
}

function decoded(slug) {
  try {
    return decodeURIComponent(slug);
  } catch {
    return null;
  }
}

/** Products from the same category first, then the rest of the store, in store order. */
function relatedProducts(products, product) {
  const others = products.filter((item) => item.id !== product.id);
  const same = product.categoryId ? others.filter((item) => item.categoryId === product.categoryId) : [];
  return [...same, ...others.filter((item) => !same.includes(item))].slice(0, RELATED);
}

export default async function ProductPage({ params }) {
  const { id, slug } = await params;
  const ids = productIdsFromSlug(slug);
  if (!ids.length) notFound();

  const [data, widgets] = await Promise.all([loadStorefront(id, { extras: false }), loadStoreWidgets(id, { home: false })]);
  if (!data || !isOpenStore(data.shop)) notFound();
  const { shop } = data;
  const product = data.products.find((item) => ids.includes(item.id));
  if (!product) notFound();

  const requestHeaders = await headers();
  const address = storeAddresses(shop, requestHeaders);
  // A renamed product keeps its old links: they lead to the current address on the same domain.
  if (decoded(slug) !== productSlug(product)) permanentRedirect(storePath(address.serving, productPath(product)));

  const link = (item) => storePath(address.serving, productPath(item));
  const category = data.categories.find((item) => item.id === product.categoryId)?.name ?? null;
  const look = storefrontLook(applyAppearance(data.theme, shop.appearance), { customCss: widgets?.customCss });

  return renderStorefront({
    look,
    shop: { id: shop.id, name: shop.name, logo: shop.logo, currency: shop.currency, locale: shop.locale, networkIp: shop.networkIp },
    products: [product],
    categories: [],
    siteUrl: address.servedOnCustom ? siteUrl() : null,
    home: storePath(address.serving),
    detail: {
      product,
      // The whole store, so a cart started on the store page keeps its other products here.
      catalog: data.products,
      category,
      related: relatedProducts(data.products, product).map((item) => ({ ...item, href: link(item) })),
    },
    structuredData: jsonLd(productStructuredData(shop, product, { category, headers: requestHeaders })),
    widgets,
  });
}
