import { DOCS_LANGS } from "@/lib/docs-lang";
import { htmlLang } from "@/lib/locales";
import { LANGUAGES as LEGAL_LANGS } from "@/content/legal-v2";
import { legalHref } from "@/lib/legal-links";

const LEGAL_SLUGS = ["terms", "privacy", "cookies", "seller-terms", "dpa"];

const SITE_URL = (process.env.NEXTAUTH_URL || "https://quickshop.kotelek.dev").replace(/\/$/, "");

// Every docs language at its own address, each listing the others.
const docsUrl = (lang) => `${SITE_URL}/docs${lang === "en" ? "" : `?lang=${lang}`}`;

export default function sitemap() {
  const now = new Date();
  const docsLanguages = Object.fromEntries(DOCS_LANGS.map((lang) => [htmlLang(lang), docsUrl(lang)]));
  return [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    ...DOCS_LANGS.map((lang) => ({
      url: docsUrl(lang),
      lastModified: now,
      changeFrequency: "monthly",
      priority: lang === "en" ? 0.7 : 0.5,
      alternates: { languages: docsLanguages },
    })),
    // Every legal document in each of its languages, each listing the other.
    ...LEGAL_SLUGS.flatMap((slug) => {
      const languages = Object.fromEntries(LEGAL_LANGS.map((lang) => [lang, `${SITE_URL}${legalHref(slug, lang)}`]));
      return LEGAL_LANGS.map((lang) => ({
        url: languages[lang],
        lastModified: now,
        changeFrequency: "yearly",
        priority: 0.3,
        alternates: { languages },
      }));
    }),
  ];
}
