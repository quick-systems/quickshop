import { DEFAULT_LANGUAGE } from "@/content/legal-v2";

// Each language of a legal document has its own address: the default language (Polish) the bare one.
export function legalHref(slug, lang) {
  return lang === DEFAULT_LANGUAGE ? `/${slug}` : `/${slug}?lang=${lang}`;
}
