// The dashboard's words in every language but English. Keys are the English texts, and a missing one shows its key.
// Each language loads on its own, so a visitor downloads only theirs.
const LOADERS = Object.freeze({
  pl: () => import("./pl/index.js"),
  de: () => import("./de/index.js"),
  fr: () => import("./fr/index.js"),
  es: () => import("./es/index.js"),
  it: () => import("./it/index.js"),
  pt: () => import("./pt/index.js"),
  nl: () => import("./nl/index.js"),
  sv: () => import("./sv/index.js"),
  nb: () => import("./nb/index.js"),
  da: () => import("./da/index.js"),
  fi: () => import("./fi/index.js"),
  cs: () => import("./cs/index.js"),
  sk: () => import("./sk/index.js"),
  hu: () => import("./hu/index.js"),
  ro: () => import("./ro/index.js"),
  tr: () => import("./tr/index.js"),
  uk: () => import("./uk/index.js"),
  ja: () => import("./ja/index.js"),
});

export const MESSAGE_LANGS = Object.freeze(Object.keys(LOADERS));

const loading = new Map();

/** The words of a language: one promise per language, or null for English, which needs none. */
export function loadMessages(lang) {
  if (!Object.hasOwn(LOADERS, lang)) return null;
  if (!loading.has(lang)) loading.set(lang, LOADERS[lang]().then((module) => module.default));
  return loading.get(lang);
}
