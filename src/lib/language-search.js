import { LOCALES } from "@/lib/locales";

/** Lower case without accents, so "cestina" finds Čeština. */
export const foldText = (text) =>
  String(text ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();

/** The languages a typed text matches, by their own name, their English name or their code, in the usual order. */
export function findLanguages(query) {
  const text = foldText(query);
  if (!text) return [...LOCALES];
  return LOCALES.filter((locale) => locale.code.startsWith(text) || foldText(locale.label).includes(text) || foldText(locale.english).includes(text));
}

/** Which of the found languages Enter should pick: the exact code, then a name that starts with the text, then the first. */
export function bestLanguage(query, found) {
  const text = foldText(query);
  return (
    found.find((locale) => locale.code === text) ??
    found.find((locale) => foldText(locale.label).startsWith(text) || foldText(locale.english).startsWith(text)) ??
    found[0] ??
    null
  );
}
