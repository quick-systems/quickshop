import { headers } from "next/headers";

import { trustedCustomDomain } from "@/lib/custom-domain-server";
import { hostedStoreSitemapCount, hostedStoreSitemapPage } from "@/lib/store-seo-server";
import { notFoundXml, urlsetXml, xmlResponse } from "@/lib/sitemap-xml";

export const dynamic = "force-dynamic";

// /sitemaps/stores/<n>.xml: the nth group of stores whose canonical address is on the platform.
export async function GET(request, { params }) {
  if (trustedCustomDomain(await headers())) return notFoundXml();
  const { file } = await params;
  const match = /^(0|[1-9]\d{0,5})\.xml$/.exec(String(file ?? ""));
  if (!match) return notFoundXml();
  const page = Number(match[1]);
  if (page >= (await hostedStoreSitemapCount())) return notFoundXml();
  return xmlResponse(urlsetXml(await hostedStoreSitemapPage(page)));
}
