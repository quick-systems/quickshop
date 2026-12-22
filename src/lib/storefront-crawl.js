import { isOpenStore, storeAddresses, storeHome, storeSitemapData, storeSitemapEntries } from "@/lib/store-seo-server";
import { urlsetXml, xmlResponse } from "@/lib/sitemap-xml";

const HEADERS = { "Cache-Control": "no-store" };

function notFound() {
  return new Response("Not found", { status: 404, headers: { ...HEADERS, "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex" } });
}

/**
 * One store's sitemap, on the address being served: a custom domain's /sitemap.xml (the proxy
 * rewrites it here) or /shop/<id>/sitemap on the platform. It lists the store and its visible
 * products only when this address is the canonical one and the store may be indexed; otherwise it
 * is empty. A store that is not open is not found.
 */
export async function sitemapResponse(request, id) {
  const store = await storeSitemapData(id);
  const entries = store ? storeSitemapEntries(store, request.headers) : null;
  if (!entries) return notFound();
  return xmlResponse(urlsetXml(entries));
}

export async function robotsResponse(request, id) {
  const store = await storeSitemapData(id);
  if (!store || !isOpenStore(store)) return notFound();
  const address = storeAddresses(store, request.headers);
  const sitemap = address.servedOnCustom ? `${storeHome(address.serving)}sitemap.xml` : `${storeHome(address.serving)}/sitemap`;
  const body = ["User-agent: *", "Allow: /", "Disallow: /api/", "", `Sitemap: ${sitemap}`, ""].join("\n");
  return new Response(body, { headers: { ...HEADERS, "Content-Type": "text/plain; charset=utf-8" } });
}
