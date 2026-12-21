import { DOCS_LANGS } from "@/lib/docs-lang";
import { htmlLang } from "@/lib/locales";

const LEGAL_PATHS = ["/terms", "/privacy", "/cookies", "/seller-terms", "/dpa"];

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
    ...LEGAL_PATHS.map((path) => ({ url: `${SITE_URL}${path}`, lastModified: now, changeFrequency: "yearly", priority: 0.3 })),
  ];
}
