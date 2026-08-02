const SITE_URL = (process.env.NEXTAUTH_URL || "https://quickshop.kotelek.dev").replace(/\/$/, "");

export default function robots() {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/app", "/api", "/auth"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
