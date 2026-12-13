import { servingShopId } from "@/lib/custom-domain-db";
import { ASK_APPROVALS_PER_MINUTE, customDomainsEnabled, validateCustomDomain } from "@/lib/custom-domain-server";
import { rateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

const reply = (body, status) =>
  new Response(body, { status, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });

export async function GET(request) {
  if (!customDomainsEnabled()) return reply("Not found", 404);
  const raw = String(new URL(request.url).searchParams.get("domain") ?? "").trim().toLowerCase().replace(/\.$/, "");
  const { domain } = validateCustomDomain(raw);
  if (!domain || domain !== raw) return reply("Not found", 404);

  let shopId;
  try {
    shopId = await servingShopId(domain, { fresh: true });
  } catch (error) {
    console.error(`custom domain check failed: ${error?.code || error?.name || "error"}`);
    return reply("Unavailable", 503);
  }
  if (!shopId) return reply("Not found", 404);

  const limit = await rateLimit("custom-domains:approvals", ASK_APPROVALS_PER_MINUTE, 60);
  if (!limit.ok) return reply("Too many certificate requests", 429);
  return reply("OK", 200);
}
