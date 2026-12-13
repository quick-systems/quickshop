import { ok, fail } from "@/lib/api";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { customDomainsEnabled, domainToken, siteUrl } from "@/lib/custom-domain-server";
import { domainContext, domainDns, domainGuard, proxyIpv4, proxyTarget } from "@/lib/custom-domain-api";
import { applyUrl, domainConnectConfig } from "@/lib/domain-connect";

export const dynamic = "force-dynamic";

export async function POST(request, { params }) {
  const config = domainConnectConfig();
  if (!customDomainsEnabled() || !config) return fail("Not found", 404);
  const ctx = await domainContext(params);
  if (ctx.error) return ctx.error;
  const refused = domainGuard(ctx);
  if (refused) return refused;
  const domain = ctx.shop.customDomain;
  if (!domain) return fail("Add a domain first");

  const limit = await rateLimit(`custom-domain:connect:${ctx.user.id}`, 10, 60);
  if (!limit.ok) return tooMany(limit.retryAfter);

  const target = await proxyTarget();
  const dns = await domainDns(ctx, target);
  if (!dns?.offer) return fail("One-click setup is not available for this domain. Add the records by hand.", 409);

  const url = applyUrl(
    {
      urlSyncUX: dns.offer.urlSyncUX,
      zone: dns.zone,
      host: dns.host,
      token: domainToken(ctx.shop.id, domain),
      ip: proxyIpv4(target),
      redirectUri: `${siteUrl()}/app/shop/${encodeURIComponent(ctx.shop.id)}/setup?domain_connect=1`,
    },
    config
  );
  return ok({ url, provider: dns.offer.provider.name });
}
