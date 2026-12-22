import { DOCS_LANGS } from "@/lib/docs-lang";
import { htmlLang } from "@/lib/locales";
import { LANGUAGES as LEGAL_LANGS } from "@/content/legal-v2";
import { legalHref } from "@/lib/legal-links";
import { MARKETING_PAGES } from "@/lib/marketing-pages";

// The platform's own pages in its sitemap (/sitemaps/platform.xml, listed by the index at /sitemap.xml).
// Add a page here to list it. Each entry:
//   path             the address under the site, starting with "/" (a query string is fine: "/docs?lang=pl")
//   changeFrequency  "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never"
//   priority         0.0 to 1.0
//   lastModified     optional: a Date or ISO string of the last real change; leave it out when unknown
//   alternates       optional: { languages: { <hreflang>: <path> } }, every language version including this one
// Customer stores are not listed here: they have their own sitemaps (store-seo-server.js).

const LEGAL_SLUGS = ["terms", "privacy", "cookies", "seller-terms", "dpa"];

// Every docs language at its own address, each listing the others.
const docsPath = (lang) => `/docs${lang === "en" ? "" : `?lang=${lang}`}`;
const docsLanguages = Object.fromEntries(DOCS_LANGS.map((lang) => [htmlLang(lang), docsPath(lang)]));

export const PLATFORM_SITEMAP_PAGES = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  ...DOCS_LANGS.map((lang) => ({
    path: docsPath(lang),
    changeFrequency: "monthly",
    priority: lang === "en" ? 0.7 : 0.5,
    alternates: { languages: docsLanguages },
  })),
  // Every legal document in each of its languages, each listing the other.
  ...LEGAL_SLUGS.flatMap((slug) => {
    const languages = Object.fromEntries(LEGAL_LANGS.map((lang) => [lang, legalHref(slug, lang)]));
    return LEGAL_LANGS.map((lang) => ({ path: languages[lang], changeFrequency: "yearly", priority: 0.3, alternates: { languages } }));
  }),
  // The landing pages, the feature pages, the comparison, the blog and the Polish pages (content/marketing/pages.js).
  ...MARKETING_PAGES,
];

/** The pages as sitemap entries with absolute URLs on siteUrl. */
export function platformSitemapEntries(siteUrl, pages = PLATFORM_SITEMAP_PAGES) {
  const absolute = (path) => `${siteUrl}${path}`;
  return pages.map((page) => ({
    url: absolute(page.path),
    lastModified: page.lastModified ?? null,
    changeFrequency: page.changeFrequency,
    priority: page.priority,
    alternates: page.alternates?.languages
      ? { languages: Object.fromEntries(Object.entries(page.alternates.languages).map(([lang, path]) => [lang, absolute(path)])) }
      : undefined,
  }));
}
