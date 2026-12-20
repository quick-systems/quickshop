import Image from "next/image";
import { cookies } from "next/headers";

import DocsShell from "@/components/docs/DocsShell";
import { DOCS } from "@/content/docs";
import { DOCS_PL } from "@/content/docs-pl";
import { DOCS_LANG_COOKIE, DOCS_UI, pickDocsLang } from "@/lib/docs-lang";

async function docsLang(searchParams) {
  const [query, jar] = await Promise.all([searchParams, cookies()]);
  return pickDocsLang({ query: query?.lang, cookie: jar.get(DOCS_LANG_COOKIE)?.value });
}

export async function generateMetadata({ searchParams }) {
  const lang = await docsLang(searchParams);
  return {
    title: DOCS_UI[lang].title,
    description: DOCS_UI[lang].description,
    alternates: {
      canonical: lang === "pl" ? "/docs?lang=pl" : "/docs",
      languages: { en: "/docs", pl: "/docs?lang=pl", "x-default": "/docs" },
    },
  };
}

export default async function DocsPage({ searchParams }) {
  const lang = await docsLang(searchParams);
  return (
    <DocsShell
      key={lang}
      lang={lang}
      docs={lang === "pl" ? DOCS_PL : DOCS}
      name="quickshop"
      accent="#a855f7"
      homeHref="/"
      logo={<Image key="logo" src="/logo.png" width={28} height={28} alt="quickshop" />}
    />
  );
}
