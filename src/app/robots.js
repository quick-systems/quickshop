import { siteUrl } from "@/lib/custom-domain-server";

// The platform's robots.txt. A custom domain gets its store's own (the proxy rewrites /robots.txt to
// /shop/<id>/robots). Private pages are kept out with noindex and sign-in, not only here.
export default function robots() {
  const site = siteUrl();
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/app", "/api", "/auth", "/admin"] }],
    sitemap: `${site}/sitemap.xml`,
    host: site,
  };
}
