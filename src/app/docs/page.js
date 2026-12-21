import Image from "next/image";
import { cookies, headers } from "next/headers";

import DocsShell from "@/components/docs/DocsShell";
import { DOCS_LANG_COOKIE, DOCS_LANGS, DOCS_UI, pickDocsLang } from "@/lib/docs-lang";
import { htmlLang } from "@/lib/locales";

// One module per language, loaded only for the language a request asks for.
const DOCS_BY_LANG = {
  en: () => import("@/content/docs").then((m) => m.DOCS),
  pl: () => import("@/content/docs-pl").then((m) => m.DOCS_PL),
  de: () => import("@/content/docs-de").then((m) => m.DOCS_DE),
  fr: () => import("@/content/docs-fr").then((m) => m.DOCS_FR),
  es: () => import("@/content/docs-es").then((m) => m.DOCS_ES),
  it: () => import("@/content/docs-it").then((m) => m.DOCS_IT),
  pt: () => import("@/content/docs-pt").then((m) => m.DOCS_PT),
  cs: () => import("@/content/docs-cs").then((m) => m.DOCS_CS),
  tr: () => import("@/content/docs-tr").then((m) => m.DOCS_TR),
  uk: () => import("@/content/docs-uk").then((m) => m.DOCS_UK),
  ja: () => import("@/content/docs-ja").then((m) => m.DOCS_JA),
  nl: () => import("@/content/docs-nl").then((m) => m.DOCS_NL),
  sv: () => import("@/content/docs-sv").then((m) => m.DOCS_SV),
  nb: () => import("@/content/docs-nb").then((m) => m.DOCS_NB),
  da: () => import("@/content/docs-da").then((m) => m.DOCS_DA),
  fi: () => import("@/content/docs-fi").then((m) => m.DOCS_FI),
  sk: () => import("@/content/docs-sk").then((m) => m.DOCS_SK),
  hu: () => import("@/content/docs-hu").then((m) => m.DOCS_HU),
  ro: () => import("@/content/docs-ro").then((m) => m.DOCS_RO),
};

const docsHref = (lang) => (lang === "en" ? "/docs" : `/docs?lang=${lang}`);

async function docsLang(searchParams) {
  const [query, jar, head] = await Promise.all([searchParams, cookies(), headers()]);
  return pickDocsLang({
    query: query?.lang,
    cookie: jar.get(DOCS_LANG_COOKIE)?.value,
    acceptLanguage: head.get("accept-language"),
  });
}

export async function generateMetadata({ searchParams }) {
  const lang = await docsLang(searchParams);
  return {
    title: DOCS_UI[lang].title,
    description: DOCS_UI[lang].description,
    alternates: {
      canonical: docsHref(lang),
      languages: {
        ...Object.fromEntries(DOCS_LANGS.map((code) => [htmlLang(code), docsHref(code)])),
        "x-default": "/docs",
      },
    },
  };
}

export default async function DocsPage({ searchParams }) {
  const lang = await docsLang(searchParams);
  const docs = await DOCS_BY_LANG[lang]();
  return (
    <DocsShell
      key={lang}
      lang={lang}
      docs={docs}
      name="quickshop"
      accent="#a855f7"
      homeHref="/"
      logo={<Image key="logo" src="/logo.png" width={28} height={28} alt="quickshop" />}
    />
  );
}
