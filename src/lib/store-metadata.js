import { minorUnitFactor, formatMoney } from "@/lib/currencies";
import { htmlLang } from "@/lib/locales";
import { storefrontStrings } from "@/lib/storefront-i18n";
import { SEO_DESCRIPTION_MAX, SEO_TITLE_MAX, cleanBlock, cleanLine, publicServerInfo, truncate } from "@/lib/store-seo";
import { isOpenStore, productPath, storeAddresses, storeHome, storeIndexing, storeUrl } from "@/lib/store-seo-server";

// Page metadata and structured data for a store's pages, built only from the store's own records.
// Every owner text passes through cleanLine/truncate first; React escapes it in the page head and
// jsonLd() (store-seo.js) escapes the structured data.

export const NOINDEX = Object.freeze({ index: false, follow: true, googleBot: { index: false, follow: true } });
const INDEX = Object.freeze({ index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } });
const GONE = Object.freeze({ title: { absolute: "Not found" }, robots: { index: false, follow: false } });

const isHttps = (value) => typeof value === "string" && /^https:\/\/[^\s"'<>]+$/.test(value) && value.length <= 500;
const ogLocale = (locale) => htmlLang(locale).replace("-", "_");

function storeDescription(shop, t) {
  const own = cleanLine(shop.seoDescription);
  if (own) return truncate(own, SEO_DESCRIPTION_MAX);
  const server = publicServerInfo(shop);
  if (server?.description) return truncate(server.description, SEO_DESCRIPTION_MAX);
  const name = cleanLine(shop.name);
  const categories = (shop.categories ?? []).map((category) => cleanLine(category.name)).filter(Boolean);
  const base = t("metaDescription", { shop: name });
  return truncate(categories.length ? `${base} ${t("metaCategories", { list: categories.join(", ") })}` : base, SEO_DESCRIPTION_MAX);
}

function visibleCount(shop) {
  return Number(shop?._count?.products ?? shop?.products?.length ?? 0);
}

function shared({ shop, address, title, description, url, indexable, extra = {} }) {
  const name = cleanLine(shop.name);
  const logo = isHttps(shop.logo) ? shop.logo : null;
  return {
    ...(address.servedOnCustom ? { metadataBase: new URL(storeHome(address.serving)) } : {}),
    title: { absolute: title },
    description,
    applicationName: name,
    authors: null,
    creator: null,
    publisher: null,
    keywords: extra.keywords ?? null,
    alternates: { canonical: url },
    robots: indexable ? INDEX : NOINDEX,
    openGraph: { type: "website", siteName: name, locale: ogLocale(shop.locale), url, title, description, ...(extra.images ? { images: extra.images } : {}) },
    twitter: { card: "summary_large_image", title, description, ...(extra.images ? { images: extra.images.map((image) => image.url) } : {}) },
    ...(logo ? { icons: { icon: logo, apple: logo } } : {}),
  };
}

/** The store home page's metadata. searchParams with paid (back from checkout) is never indexed. */
export function storeMetadata({ shop, headers, searchParams = {} }) {
  if (!isOpenStore(shop)) return GONE;
  const address = storeAddresses(shop, headers);
  const t = storefrontStrings(shop.locale);
  const title = truncate(cleanLine(shop.seoTitle) || t("metaTitle", { shop: cleanLine(shop.name) }), SEO_TITLE_MAX);
  const indexable = storeIndexing(shop, visibleCount(shop)).index && !(searchParams && searchParams.paid !== undefined);
  const server = publicServerInfo(shop);
  const keywords = [...(shop.categories ?? []).map((category) => cleanLine(category.name)), ...(server?.gameModes ?? [])].filter(Boolean);
  return shared({
    shop,
    address,
    title,
    description: storeDescription(shop, t),
    url: storeHome(address.canonical),
    indexable,
    extra: { keywords: keywords.length ? [...new Set(keywords)] : null },
  });
}

function productDescription(shop, product, t) {
  const own = cleanLine(product.description);
  if (own) return truncate(own, SEO_DESCRIPTION_MAX);
  return truncate(
    t("productMetaDescription", { product: cleanLine(product.name), shop: cleanLine(shop.name), price: formatMoney(Number(product.price), shop.currency) }),
    SEO_DESCRIPTION_MAX
  );
}

/** A product page's metadata, or a not found one when the product is hidden, gone or the store is closed. */
export function productMetadata({ shop, product, headers }) {
  if (!isOpenStore(shop) || !product) return GONE;
  const address = storeAddresses(shop, headers);
  const t = storefrontStrings(shop.locale);
  const title = truncate(`${cleanLine(product.name)} - ${cleanLine(shop.name)}`, SEO_TITLE_MAX);
  const image = isHttps(product.icon) ? [{ url: product.icon, alt: cleanLine(product.name) }] : null;
  const category = cleanLine(product.category?.name);
  return shared({
    shop,
    address,
    title,
    description: productDescription(shop, product, t),
    url: storeUrl(address.canonical, productPath(product)),
    indexable: storeIndexing(shop, visibleCount(shop)).index,
    extra: { images: image, keywords: category ? [category] : null },
  });
}

/** The store can take an order right now: open, not closing, with a Stripe account. */
function canSell(shop) {
  return isOpenStore(shop) && !shop.owner.deletionRequestedAt && Boolean(shop.owner.stripeAccountId);
}

/** WebSite for the store, and Organization for the server when its owner shows server details. */
export function storeStructuredData(shop, headers) {
  const address = storeAddresses(shop, headers);
  const url = storeHome(address.canonical);
  const name = cleanLine(shop.name);
  const server = publicServerInfo(shop);
  const description = server?.description ? truncate(server.description, 300) : null;
  const graph = [
    { "@type": "WebSite", "@id": `${url}#website`, name, url, inLanguage: htmlLang(shop.locale) },
  ];
  if (server) {
    graph.push({
      "@type": "Organization",
      "@id": `${url}#organization`,
      name,
      url,
      ...(isHttps(shop.logo) ? { logo: shop.logo } : {}),
      ...(description ? { description } : {}),
      ...(server.links.length ? { sameAs: server.links.map((link) => link.url) } : {}),
    });
    graph[0].publisher = { "@id": `${url}#organization` };
  }
  return { "@context": "https://schema.org", "@graph": graph };
}

/** Product and BreadcrumbList for a product page, from the product's own fields only: no ratings or reviews. */
export function productStructuredData(shop, product, { category = null, headers } = {}) {
  const address = storeAddresses(shop, headers);
  const home = storeHome(address.canonical);
  const url = storeUrl(address.canonical, productPath(product));
  const name = cleanLine(product.name);
  const description = cleanBlock(product.description);
  const decimals = Math.log10(minorUnitFactor(shop.currency));
  const offer = {
    "@type": "Offer",
    url,
    price: Number(product.price).toFixed(decimals),
    priceCurrency: shop.currency,
    // Listed products are digital goods with no stock count: they can be bought whenever the store can sell.
    ...(canSell(shop) ? { availability: "https://schema.org/InStock" } : {}),
  };
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Product",
        "@id": `${url}#product`,
        name,
        url,
        sku: product.id,
        ...(description ? { description: truncate(description, 500) } : {}),
        ...(isHttps(product.icon) ? { image: [product.icon] } : {}),
        ...(cleanLine(category) ? { category: cleanLine(category) } : {}),
        offers: offer,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: cleanLine(shop.name), item: home },
          { "@type": "ListItem", position: 2, name, item: url },
        ],
      },
    ],
  };
}
