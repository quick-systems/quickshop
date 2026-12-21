import { cookies, headers } from "next/headers";

import { DEFAULT_DOCUMENT_LANG, documentLang, storefrontPageId } from "@/lib/document-lang";
import { PAGE_HEADER, pageAddress } from "@/lib/page-address";
import { HOME_LANG_COOKIE } from "@/lib/home-lang";
import { htmlLang } from "@/lib/locales";
import { storefrontHead } from "@/lib/storefront-head";

async function storefrontLang(id) {
  try {
    const shop = await storefrontHead(id);
    return shop?.onboardingCompleted ? htmlLang(shop.locale) : DEFAULT_DOCUMENT_LANG;
  } catch {
    // The storefront page reports its own failure; the document language stays English.
    return DEFAULT_DOCUMENT_LANG;
  }
}

/**
 * The document language of the page being rendered, for <html lang>. A prerendered page
 * (dynamic = "force-static") gets no request headers and declares English.
 */
export async function requestDocumentLang() {
  const [list, jar] = await Promise.all([headers(), cookies()]);
  const page = pageAddress(list.get(PAGE_HEADER));
  if (!page) return DEFAULT_DOCUMENT_LANG;
  const shopId = storefrontPageId(page.pathname);
  if (shopId) return storefrontLang(shopId);
  return documentLang({
    pathname: page.pathname,
    lang: page.lang,
    cookie: jar.get(HOME_LANG_COOKIE)?.value,
    country: list.get("x-vercel-ip-country"),
    acceptLanguage: list.get("accept-language"),
  });
}
