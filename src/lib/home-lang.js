// Language of the marketing pages: English or Polish, chosen like quickpay's
// landing page (a saved choice, then the visitor's country, then the browser).

export const HOME_LANGS = Object.freeze(["en", "pl"]);
export const HOME_LANG_COOKIE = "qs_lang";
export const HOME_LANG_MAX_AGE = 60 * 60 * 24 * 365;
export const HOME_LANG_LABELS = Object.freeze({ en: "English", pl: "Polski" });

export function normaliseHomeLang(value) {
  return HOME_LANGS.includes(value) ? value : null;
}

export function prefersPolish(header) {
  const ranked = String(header ?? "")
    .split(",")
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((param) => param.trim().match(/^q=([\d.]+)$/)).find(Boolean);
      return { base: tag.trim().toLowerCase().split("-")[0], q: q ? Number(q[1]) : 1, index };
    })
    .filter((entry) => HOME_LANGS.includes(entry.base) && entry.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);
  return ranked[0]?.base === "pl";
}

export function pickHomeLang({ cookie, country, acceptLanguage } = {}) {
  const chosen = normaliseHomeLang(cookie);
  if (chosen) return chosen;
  if (String(country ?? "").trim().toUpperCase() === "PL") return "pl";
  return prefersPolish(acceptLanguage) ? "pl" : "en";
}
