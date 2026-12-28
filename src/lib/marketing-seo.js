// Metadata and structured data for the marketing pages (src/content/marketing/pages.js).
// Pure functions: the pages call them at build or request time and the tests call them directly.

import { PLAN_CURRENCIES, PLAN_IDS, planCatalog } from "@/lib/plans";

export const SITE_NAME = "quickshop";
// "quickshop" alone is a generic name, so the structured data also says what it is for.
export const ALTERNATE_NAMES = Object.freeze(["quickshop for Minecraft", "quickshop Minecraft"]);
const DEFAULT_SITE_URL = "https://quickshop.kotelek.dev";

export function marketingSiteUrl(env = process.env) {
  return (env.NEXTAUTH_URL || DEFAULT_SITE_URL).replace(/\/$/, "");
}

const OG_LOCALE = { en: "en_US", pl: "pl_PL" };
const LOGO = { url: "/logo.png", width: 512, height: 512, alt: "quickshop" };

/** An absolute address for a path on this site. */
export const absoluteUrl = (path, env = process.env) => `${marketingSiteUrl(env)}${path === "/" ? "/" : path}`;

/**
 * hreflang alternates for a page: every language it exists in, plus x-default on the English one.
 * A page without a translation lists only itself, which keeps the pairs symmetric.
 */
export function languageAlternates(page) {
  const languages = { ...(page.alternates ?? {}), [page.lang]: page.path };
  if (Object.keys(languages).length < 2) return null;
  return { ...languages, "x-default": languages.en ?? page.path };
}

/** The Next.js metadata object of a marketing page. */
export function marketingMetadata(page) {
  const languages = languageAlternates(page);
  const article = page.type === "article";
  return {
    title: { absolute: page.title },
    description: page.description,
    alternates: { canonical: page.path, ...(languages ? { languages } : {}) },
    openGraph: {
      type: article ? "article" : "website",
      siteName: SITE_NAME,
      url: page.path,
      locale: OG_LOCALE[page.lang] ?? OG_LOCALE.en,
      ...(languages ? { alternateLocale: Object.keys(languages).filter((lang) => lang !== page.lang && lang !== "x-default").map((lang) => OG_LOCALE[lang]) } : {}),
      title: page.title,
      description: page.description,
      images: [LOGO],
      ...(article ? { publishedTime: page.published, modifiedTime: page.modified ?? page.published, authors: [page.author ?? "xKotelek"] } : {}),
    },
    twitter: {
      card: "summary",
      title: page.title,
      description: page.description,
      images: [LOGO.url],
    },
  };
}

/**
 * JSON for a <script type="application/ld+json">. Escapes <, > and & so no value can close the
 * script element, and the two line separators that older parsers treat as line ends.
 */
export function jsonLdString(data) {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function organizationLd(env = process.env) {
  const site = marketingSiteUrl(env);
  return {
    "@type": "Organization",
    "@id": `${site}/#organization`,
    name: SITE_NAME,
    alternateName: ALTERNATE_NAMES,
    url: `${site}/`,
    logo: `${site}/logo.png`,
    founder: { "@type": "Person", name: "xKotelek", url: "https://kotelek.dev" },
    sameAs: ["https://github.com/quick-systems"],
  };
}

export function websiteLd(env = process.env) {
  const site = marketingSiteUrl(env);
  return {
    "@type": "WebSite",
    "@id": `${site}/#website`,
    name: SITE_NAME,
    alternateName: ALTERNATE_NAMES,
    url: `${site}/`,
    inLanguage: ["en", "pl"],
    publisher: { "@id": `${site}/#organization` },
  };
}

const PLAN_DESCRIPTION = {
  en: (plan) =>
    [
      `${plan.feePercent}% platform fee per sale`,
      plan.maxShops == null ? "unlimited stores under fair use" : plan.maxShops === 1 ? "1 store" : `up to ${plan.maxShops} stores`,
      plan.limits?.teamMembers ? `${plan.limits.teamMembers} team members per store` : "owner only",
      plan.id === "BASIC" ? "free forever" : "renews monthly until cancelled",
    ].join(", "),
  pl: (plan) =>
    [
      `Prowizja platformy ${plan.feePercent}% od sprzedaży`,
      plan.maxShops == null ? "bez limitu sklepów w ramach uczciwego użytkowania" : plan.maxShops === 1 ? "1 sklep" : `do ${plan.maxShops} sklepów`,
      plan.limits?.teamMembers ? `zespół do ${plan.limits.teamMembers} osób na sklep` : "tylko właściciel",
      plan.id === "BASIC" ? "za darmo" : "odnawia się co miesiąc do anulowania",
    ].join(", "),
};

/** The product with its real plan prices from plans.js. No ratings or reviews: there are none to cite. */
export function softwareApplicationLd(lang = "en", env = process.env, catalog = planCatalog()) {
  const site = marketingSiteUrl(env);
  const describe = PLAN_DESCRIPTION[lang] ?? PLAN_DESCRIPTION.en;
  return {
    "@type": "SoftwareApplication",
    "@id": `${site}/#software`,
    name: SITE_NAME,
    url: `${site}/`,
    applicationCategory: "BusinessApplication",
    applicationSubCategory: "Minecraft server webstore",
    operatingSystem: "Web",
    inLanguage: lang,
    description:
      lang === "pl"
        ? "Sklep internetowy dla serwerów Minecraft: płatności na twoje konto Stripe i automatyczne wydawanie zakupów przez plugin na Spigot, Paper, Folia i Velocity."
        : "A webstore for Minecraft servers: payments go to your own Stripe account and a plugin delivers purchases on Spigot, Paper, Folia and Velocity.",
    publisher: { "@id": `${site}/#organization` },
    offers: PLAN_IDS.flatMap((id) =>
      PLAN_CURRENCIES.map((currency) => ({
        "@type": "Offer",
        name: catalog[id].name,
        price: String(catalog[id].prices[currency]),
        priceCurrency: currency,
        description: describe(catalog[id]),
        url: `${site}${lang === "pl" ? "/pl/cennik" : "/pricing"}`,
      })),
    ),
  };
}

/** Breadcrumbs from the home page down to this page. items: [{ name, path }]. */
export function breadcrumbLd(items, env = process.env) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path, env),
    })),
  };
}

export function blogPostingLd(post, env = process.env) {
  const site = marketingSiteUrl(env);
  const url = absoluteUrl(post.path, env);
  return {
    "@type": "BlogPosting",
    "@id": `${url}#article`,
    headline: post.headline ?? post.title,
    description: post.description,
    inLanguage: post.lang,
    datePublished: post.published,
    dateModified: post.modified ?? post.published,
    mainEntityOfPage: url,
    url,
    image: `${site}/logo.png`,
    author: { "@type": "Person", name: post.author ?? "xKotelek", url: "https://kotelek.dev" },
    publisher: { "@id": `${site}/#organization` },
  };
}

/** One JSON-LD document holding several nodes. */
export const ldGraph = (...nodes) => ({ "@context": "https://schema.org", "@graph": nodes.filter(Boolean) });
