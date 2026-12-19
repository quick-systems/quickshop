// Storefront languages the homepage demo store offers (the storefront itself has 19).
export const SHOWCASE_LOCALES = Object.freeze([
  Object.freeze({ code: "en", label: "English" }),
  Object.freeze({ code: "pl", label: "Polski" }),
  Object.freeze({ code: "de", label: "Deutsch" }),
  Object.freeze({ code: "es", label: "Español" }),
  Object.freeze({ code: "fr", label: "Français" }),
  Object.freeze({ code: "pt", label: "Português" }),
]);

export const SHOWCASE_LOCALE_CODES = Object.freeze(SHOWCASE_LOCALES.map((locale) => locale.code));
