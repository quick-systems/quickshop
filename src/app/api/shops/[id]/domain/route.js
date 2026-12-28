import { prisma } from "@/lib/prisma";
import { ok, fail } from "@/lib/api";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { TXT_PREFIX, txtHost } from "@/lib/custom-domain";
import { dnsRecords, domainZone, isApexDomain, relativeName } from "@/lib/custom-domain-zone";
import { customDomainsEnabled, domainToken, validateCustomDomain } from "@/lib/custom-domain-server";
import { checkDomainDns, ownershipValues } from "@/lib/custom-domain-dns";
import { forgetDomain } from "@/lib/custom-domain-db";
import { forgetStoreSeo } from "@/lib/store-seo-server";
import { DOMAIN_SELECT, dnsView, domainContext, domainDns, domainGuard, proxyTarget } from "@/lib/custom-domain-api";

export const dynamic = "force-dynamic";

function domainView(shop, target, allowed, dns) {
  if (!shop.customDomain) return null;
  const verified = Boolean(shop.customDomainVerifiedAt);
  return {
    name: shop.customDomain,
    apex: isApexDomain(shop.customDomain),
    verified,
    verifiedAt: shop.customDomainVerifiedAt,
    live: verified && allowed,
    records: dnsRecords(shop.customDomain, { ...target, token: domainToken(shop.id, shop.customDomain) }),
    dns: dnsView(dns),
  };
}

async function payload(ctx, target, extra = {}, dns) {
  const resolved = dns === undefined ? await domainDns(ctx, target) : dns;
  return { enabled: true, allowed: ctx.allowed, owned: ctx.owned, target, domain: domainView(ctx.shop, target, ctx.allowed, resolved), ...extra };
}

export async function GET(request, { params }) {
  if (!customDomainsEnabled()) return ok({ enabled: false });
  const ctx = await domainContext(params);
  if (ctx.error) return ctx.error;
  return ok(await payload(ctx, await proxyTarget()));
}

async function takeOver(shop, domain) {
  const holder = await prisma.shop.findFirst({ where: { customDomain: domain, id: { not: shop.id } }, select: { id: true } });
  if (!holder) return { ok: true };
  const mine = `${TXT_PREFIX}${domainToken(shop.id, domain)}`;
  const theirs = `${TXT_PREFIX}${domainToken(holder.id, domain)}`;
  const txt = await ownershipValues(domain);
  if (!txt.failed && txt.values.includes(mine) && !txt.values.includes(theirs)) return { ok: true, holderId: holder.id };
  return {
    ok: false,
    response: Response.json(
      {
        error: true,
        message: "This domain is connected to another quickshop store. If the domain is yours, add the TXT record below, delete any other quickshop-verify= TXT record with the same name, wait a few minutes, then add the domain again.",
        record: { type: "TXT", name: relativeName(txtHost(domain), domainZone(domain).zone), host: txtHost(domain), value: mine },
      },
      { status: 409 }
    ),
  };
}

export async function PUT(request, { params }) {
  if (!customDomainsEnabled()) return fail("Not found", 404);
  const ctx = await domainContext(params);
  if (ctx.error) return ctx.error;
  const refused = domainGuard(ctx);
  if (refused) return refused;

  const limit = await rateLimit(`custom-domain:set:${ctx.user.id}`, 10, 60);
  if (!limit.ok) return tooMany(limit.retryAfter);

  let body;
  try {
    body = await request.json();
  } catch {
    return fail("Body must be JSON");
  }
  const { domain, error } = validateCustomDomain(body?.domain);
  if (error) return fail(error);

  const target = await proxyTarget();
  if (domain === ctx.shop.customDomain) return ok(await payload(ctx, target));
  if (isApexDomain(domain) && !target.ips.length) {
    return fail("Root domains are not available yet. Use a subdomain, like shop.example.com.");
  }

  const claim = await takeOver(ctx.shop, domain);
  if (!claim.ok) return claim.response;

  let shop;
  try {
    shop = await prisma.$transaction(async (tx) => {
      if (claim.holderId) {
        await tx.shop.update({ where: { id: claim.holderId }, data: { customDomain: null, customDomainVerifiedAt: null } });
      }
      return tx.shop.update({
        where: { id: ctx.shop.id },
        data: { customDomain: domain, customDomainVerifiedAt: null },
        select: DOMAIN_SELECT,
      });
    });
  } catch (err) {
    if (err?.code === "P2002") return fail("This domain is connected to another quickshop store", 409);
    throw err;
  }
  forgetDomain(ctx.shop.customDomain);
  forgetDomain(domain);
  forgetStoreSeo(ctx.shop.id);
  return ok(await payload({ ...ctx, shop }, target));
}

export async function POST(request, { params }) {
  if (!customDomainsEnabled()) return fail("Not found", 404);
  const ctx = await domainContext(params);
  if (ctx.error) return ctx.error;
  const refused = domainGuard(ctx);
  if (refused) return refused;
  if (!ctx.shop.customDomain) return fail("Add a domain first");

  const limit = await rateLimit(`custom-domain:check:${ctx.user.id}`, 12, 60);
  if (!limit.ok) return tooMany(limit.retryAfter);

  const target = await proxyTarget();
  const domain = ctx.shop.customDomain;
  const dns = await domainDns(ctx, target);
  const check = await checkDomainDns(domain, {
    ...target,
    token: domainToken(ctx.shop.id, domain),
    cloudflare: dns?.provider.id === "cloudflare",
  });

  let shop = ctx.shop;
  if (check.ok && !shop.customDomainVerifiedAt) {
    const updated = await prisma.shop.updateMany({
      where: { id: shop.id, customDomain: domain },
      data: { customDomainVerifiedAt: new Date() },
    });
    if (updated.count) shop = await prisma.shop.findUnique({ where: { id: shop.id }, select: DOMAIN_SELECT });
    forgetDomain(domain);
    forgetStoreSeo(shop.id);
  }
  return ok(await payload({ ...ctx, shop }, target, { check }, dns));
}

export async function DELETE(request, { params }) {
  const ctx = await domainContext(params);
  if (ctx.error) return ctx.error;
  if (!ctx.owned) return fail("Only the shop owner can change the custom domain", 403);
  const shop = await prisma.shop.update({
    where: { id: ctx.shop.id },
    data: { customDomain: null, customDomainVerifiedAt: null },
    select: DOMAIN_SELECT,
  });
  forgetDomain(ctx.shop.customDomain);
  forgetStoreSeo(ctx.shop.id);
  if (!customDomainsEnabled()) return ok({ enabled: false });
  return ok(await payload({ ...ctx, shop }, await proxyTarget()));
}
