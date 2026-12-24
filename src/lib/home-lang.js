import { LOCALES } from "@/lib/locales";

// Language of the marketing pages and the dashboard: the 19 store languages, chosen like quickpay's landing page
// (a saved choice, then Polish for visitors from Poland, then the browser, then the country).

export const HOME_LANGS = Object.freeze(LOCALES.map((locale) => locale.code));
export const HOME_LANG_COOKIE = "qs_lang";
export const HOME_LANG_MAX_AGE = 60 * 60 * 24 * 365;
// Each language named in itself.
export const HOME_LANG_LABELS = Object.freeze(Object.fromEntries(LOCALES.map((locale) => [locale.code, locale.label])));

// The dashboard speaks the same languages.
export const PANEL_LANGS = HOME_LANGS;
export const PANEL_LANG_LABELS = HOME_LANG_LABELS;

// Countries whose visitors read one of the site's languages, for when the browser does not say (the same map as
// quickpay's site-lang.js). Countries with more than one language (Belgium, Switzerland, Canada, Luxembourg) are
// left to the browser.
const COUNTRY_LANG = Object.freeze({
  PL: "pl",
  DE: "de", AT: "de", LI: "de",
  FR: "fr", MC: "fr",
  ES: "es", MX: "es", AR: "es", CO: "es", CL: "es", PE: "es", VE: "es", EC: "es", GT: "es", CU: "es", BO: "es",
  DO: "es", HN: "es", PY: "es", SV: "es", NI: "es", CR: "es", PA: "es", UY: "es",
  IT: "it", SM: "it", VA: "it",
  BR: "pt", PT: "pt",
  NL: "nl",
  SE: "sv",
  NO: "nb",
  DK: "da",
  FI: "fi",
  CZ: "cs",
  SK: "sk",
  HU: "hu",
  RO: "ro", MD: "ro",
  TR: "tr",
  UA: "uk",
  JP: "ja",
});

// Browser tags whose language the site speaks under another code.
const ALIASES = Object.freeze({ no: "nb", nn: "nb" });

export function normaliseHomeLang(value) {
  const lang = typeof value === "string" ? value.trim().toLowerCase() : "";
  return HOME_LANGS.includes(lang) ? lang : null;
}

export function countryHomeLang(country) {
  return COUNTRY_LANG[String(country ?? "").trim().toUpperCase()] ?? null;
}

/** The first language in an Accept-Language header (by weight, then order) that the site speaks, or null. */
export function browserHomeLang(header) {
  const ranked = String(header ?? "")
    .split(",")
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((param) => param.trim().match(/^q=([\d.]+)$/)).find(Boolean);
      const base = tag.trim().toLowerCase().split("-")[0];
      return { lang: ALIASES[base] ?? base, q: q ? Number(q[1]) : 1, index };
    })
    .filter((entry) => HOME_LANGS.includes(entry.lang) && entry.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);
  return ranked[0]?.lang ?? null;
}

// A saved choice wins. Visitors from Poland get Polish, as they always have; everyone else gets their browser's
// language when the site speaks it, then their country's, then English.
export function pickHomeLang({ cookie, country, acceptLanguage } = {}) {
  const chosen = normaliseHomeLang(cookie);
  if (chosen) return chosen;
  const local = countryHomeLang(country);
  if (local === "pl") return "pl";
  return browserHomeLang(acceptLanguage) ?? local ?? "en";
}

/** The dashboard's language for a homepage language: the same one, English for a code the site does not speak. */
export function panelLang(lang) {
  return PANEL_LANGS.includes(lang) ? lang : "en";
}

/** Saves the visitor's language for a year, for the homepage, the docs and the dashboard. */
export function saveLang(lang) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${HOME_LANG_COOKIE}=${lang}; Path=/; Max-Age=${HOME_LANG_MAX_AGE}; SameSite=Lax${secure}`;
}
