import { headers } from "next/headers";

import { trustedCustomDomain, siteUrl } from "@/lib/custom-domain-server";
import { platformSitemapEntries } from "@/lib/platform-sitemap-pages";
import { notFoundXml, urlsetXml, xmlResponse } from "@/lib/sitemap-xml";

export const dynamic = "force-dynamic";

export async function GET() {
  if (trustedCustomDomain(await headers())) return notFoundXml();
  return xmlResponse(urlsetXml(platformSitemapEntries(siteUrl())));
}
