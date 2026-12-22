// Sitemap and sitemap index XML (sitemaps.org 0.9), with hreflang alternates for pages that have them.

export const escapeXml = (value) =>
  String(value).replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]);

const HEADERS = { "Content-Type": "application/xml; charset=utf-8" };

function lastmod(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function urlXml(entry) {
  const parts = [`<loc>${escapeXml(entry.url)}</loc>`];
  for (const [lang, href] of Object.entries(entry.alternates?.languages ?? {})) {
    parts.push(`<xhtml:link rel="alternate" hreflang="${escapeXml(lang)}" href="${escapeXml(href)}"/>`);
  }
  const modified = lastmod(entry.lastModified);
  if (modified) parts.push(`<lastmod>${modified}</lastmod>`);
  if (entry.changeFrequency) parts.push(`<changefreq>${escapeXml(entry.changeFrequency)}</changefreq>`);
  if (typeof entry.priority === "number") parts.push(`<priority>${entry.priority.toFixed(1)}</priority>`);
  return `<url>${parts.join("")}</url>`;
}

export function urlsetXml(entries) {
  const alternates = entries.some((entry) => entry.alternates?.languages && Object.keys(entry.alternates.languages).length);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${alternates ? ' xmlns:xhtml="http://www.w3.org/1999/xhtml"' : ""}>`,
    ...entries.map(urlXml),
    "</urlset>",
    "",
  ].join("\n");
}

export function sitemapIndexXml(sitemaps) {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...sitemaps.map((item) => {
      const modified = lastmod(item.lastModified);
      return `<sitemap><loc>${escapeXml(item.url)}</loc>${modified ? `<lastmod>${modified}</lastmod>` : ""}</sitemap>`;
    }),
    "</sitemapindex>",
    "",
  ].join("\n");
}

// Never cached on the way: a custom domain's request reaches the same paths, told apart only by the
// proxy's signed header, so a shared cache could hand one store's file to another host. The data behind
// each file is cached instead (store-seo-server.js).
export function xmlResponse(xml) {
  return new Response(xml, { headers: { ...HEADERS, "Cache-Control": "no-store" } });
}

export function notFoundXml() {
  return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
