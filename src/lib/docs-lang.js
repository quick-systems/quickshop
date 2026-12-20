import { HOME_LANG_COOKIE, normaliseHomeLang } from "@/lib/home-lang";

// The docs speak English or Polish: ?lang= in the link wins, then the language saved
// on the homepage (the qs_lang cookie), then English.
export const DOCS_LANGS = Object.freeze(["en", "pl"]);
export const DOCS_LANG_COOKIE = HOME_LANG_COOKIE;

export function pickDocsLang({ query, cookie } = {}) {
  const asked = Array.isArray(query) ? query[0] : query;
  const lang = typeof asked === "string" ? asked.trim().toLowerCase() : null;
  return normaliseHomeLang(lang) ?? normaliseHomeLang(cookie) ?? "en";
}

// Matches [label](#slug), the only link the docs text may carry.
export const DOCS_LINK = /\[([^\]]+)\]\(#([a-z0-9-]+)\)/g;

export function plainDocsText(text) {
  return String(text ?? "").replace(DOCS_LINK, "$1");
}

export const DOCS_UI = Object.freeze({
  en: Object.freeze({
    title: "Documentation",
    description: "Learn how to set up a quickshop item shop for your game server: create a shop, connect Stripe, add products, install the plugin and get paid.",
    search: "Search docs",
    noMatch: 'No pages match "{query}".',
    menu: "Menu",
    close: "Close",
    back: "Back to site",
    previous: "Previous",
    next: "Next",
    language: "Language",
    nav: "Documentation pages",
    copyright: "Copyright \u00a9",
  }),
  pl: Object.freeze({
    title: "Dokumentacja",
    description: "Dowiedz się, jak uruchomić sklep quickshop dla swojego serwera Minecraft: załóż sklep, połącz Stripe, dodaj produkty, zainstaluj plugin i zarabiaj.",
    search: "Szukaj w dokumentacji",
    noMatch: "Brak stron pasujących do „{query}”.",
    menu: "Menu",
    close: "Zamknij",
    back: "Wróć na stronę",
    previous: "Poprzednia",
    next: "Następna",
    language: "Język",
    nav: "Strony dokumentacji",
    copyright: "\u00a9",
  }),
});
