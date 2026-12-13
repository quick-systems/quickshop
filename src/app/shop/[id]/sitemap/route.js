import { sitemapResponse } from "@/lib/storefront-crawl";

export const dynamic = "force-dynamic";

export async function GET(request, { params }) {
  const { id } = await params;
  return sitemapResponse(request, id);
}
