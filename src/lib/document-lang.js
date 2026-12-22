// The language the <html> element declares, chosen the way each page chooses its own:
// the homepage from the saved choice, the country and the browser (any of the 19 store
// languages; the dashboard English or Polish), the docs from ?lang=, the
// saved choice and the browser, the legal documents from ?lang= (Polish by default) and a
// storefront from its store language. Every other page is English.
//
// The root layout cannot see the address it renders: the proxy passes it on (page-address.js).

import { pickDocsLang } from "@/lib/docs-lang";
import { panelLang, pickHomeLang } from "@/lib/home-lang";
import { htmlLang } from "@/lib/locales";
import { normaliseLanguage } from "@/content/legal-v2";

export const DEFAULT_DOCUMENT_LANG = "en";
export const LEGAL_PAGE_PATHS = Object.freeze(["/terms", "/privacy", "/cookies", "/seller-terms", "/dpa"]);

// A store home (/shop/<id>) or one of its product pages (/shop/<id>/products/<slug>).
const STOREFRONT_PATH = /^\/shop\/([^/]+)(?:\/products\/[^/]+)?$/;

/** The shop id of a storefront address (/shop/<id> or a product page under it), or null for any other page, theme previews included. */
export function storefrontPageId(pathname) {
  const match = STOREFRONT_PATH.exec(String(pathname ?? ""));
  if (!match) return null;
  try {
    const id = decodeURIComponent(match[1]);
    return id && id !== "theme-preview" ? id : null;
  } catch {
    return null;
  }
}

/** The document language of any page but a storefront, which needs its shop's language. */
export function documentLang({ pathname, lang, cookie, country, acceptLanguage } = {}) {
  // The homepage and the dashboard share one language choice; the dashboard reads any language but Polish in English.
  if (pathname === "/") return htmlLang(pickHomeLang({ cookie, country, acceptLanguage }));
  if (pathname === "/app" || String(pathname ?? "").startsWith("/app/")) return panelLang(pickHomeLang({ cookie, country, acceptLanguage }));
  // The Polish marketing pages live under /pl.
  if (pathname === "/pl" || String(pathname ?? "").startsWith("/pl/")) return "pl";
  if (pathname === "/docs") return htmlLang(pickDocsLang({ query: lang, cookie, acceptLanguage }));
  if (LEGAL_PAGE_PATHS.includes(pathname)) return normaliseLanguage(lang ?? undefined);
  return DEFAULT_DOCUMENT_LANG;
}
