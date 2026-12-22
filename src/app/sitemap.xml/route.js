import { headers } from "next/headers";

import { trustedCustomDomain, siteUrl } from "@/lib/custom-domain-server";
import { hostedStoreSitemapCount } from "@/lib/store-seo-server";
import { notFoundXml, sitemapIndexXml, xmlResponse } from "@/lib/sitemap-xml";

export const dynamic = "force-dynamic";

// The platform's sitemap index: its own pages, then the stores whose canonical address is on the
// platform, 200 stores to a file. A custom domain's /sitemap.xml is that store's own (the proxy
// rewrites it), so this never answers for one.
export async function GET() {
  if (trustedCustomDomain(await headers())) return notFoundXml();
  const site = siteUrl();
  let pages = 0;
  try {
    pages = await hostedStoreSitemapCount();
  } catch (error) {
    console.error(`store sitemap count failed: ${error?.code || error?.name || "error"}`);
  }
  return xmlResponse(
    sitemapIndexXml([
      { url: `${site}/sitemaps/platform.xml` },
      ...Array.from({ length: pages }, (_, page) => ({ url: `${site}/sitemaps/stores/${page}.xml` })),
    ])
  );
}
