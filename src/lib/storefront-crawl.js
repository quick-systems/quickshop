import { prisma } from "@/lib/prisma";
import { PLAN_FIELDS } from "@/lib/plans";
import { customDomainHome, siteUrl } from "@/lib/custom-domain-server";

const HEADERS = { "Cache-Control": "no-store" };

const escapeXml = (value) =>
  String(value).replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]);

async function storefrontHome(request, id) {
  const shop = await prisma.shop.findUnique({
    where: { id },
    select: {
      id: true,
      onboardingCompleted: true,
      updatedAt: true,
      customDomain: true,
      customDomainVerifiedAt: true,
      owner: { select: { ...PLAN_FIELDS } },
    },
  });
  if (!shop?.onboardingCompleted) return null;
  const custom = customDomainHome(request.headers, shop);
  return { shop, custom, url: custom ?? `${siteUrl()}/shop/${shop.id}` };
}

export async function sitemapResponse(request, id) {
  const home = await storefrontHome(request, id);
  if (!home) return new Response("Not found", { status: 404, headers: HEADERS });
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    `<url><loc>${escapeXml(home.url)}</loc><lastmod>${home.shop.updatedAt.toISOString()}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>`,
    "</urlset>",
    "",
  ].join("\n");
  return new Response(xml, { headers: { ...HEADERS, "Content-Type": "application/xml; charset=utf-8" } });
}

export async function robotsResponse(request, id) {
  const home = await storefrontHome(request, id);
  if (!home) return new Response("Not found", { status: 404, headers: HEADERS });
  const sitemap = home.custom ? `${home.custom}sitemap.xml` : `${home.url}/sitemap`;
  const body = ["User-agent: *", "Allow: /", "Disallow: /api/", "", `Sitemap: ${sitemap}`, ""].join("\n");
  return new Response(body, { headers: { ...HEADERS, "Content-Type": "text/plain; charset=utf-8" } });
}
