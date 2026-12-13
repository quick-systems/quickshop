import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { shopAccessWhere } from "@/lib/shop-access";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { TXT_PREFIX, dnsRecords, isApexDomain, txtHost } from "@/lib/custom-domain";
import {
  customDomainsEnabled,
  domainToken,
  planAllowsCustomDomain,
  proxyHost,
  proxyIps,
  validateCustomDomain,
} from "@/lib/custom-domain-server";
import { checkDomainDns, ownershipValues, proxyAddresses } from "@/lib/custom-domain-dns";
import { forgetDomain } from "@/lib/custom-domain-db";

export const dynamic = "force-dynamic";

const SELECT = {
  id: true,
  ownerId: true,
  customDomain: true,
  customDomainVerifiedAt: true,
  owner: { select: { accountType: true } },
};

const NOT_OWNER = "Only the shop owner can change the custom domain";
const PRO_ONLY = "Custom domains are part of Pro";

async function context(params) {
  const { user, error } = await requireUser();
  if (error) return { error };
  const { id } = await params;
  const shop = await prisma.shop.findFirst({ where: { id, ...shopAccessWhere(user.id) }, select: SELECT });
  if (!shop) return { error: fail("Unknown shop", 404) };
  return { user, shop, owned: shop.ownerId === user.id, allowed: planAllowsCustomDomain(shop.owner?.accountType) };
}

async function proxyTarget() {
  const host = proxyHost();
  const ips = await proxyAddresses({ host, ips: proxyIps() }).catch(() => []);
  return { host, ips };
}

function domainView(shop, target, allowed) {
  if (!shop.customDomain) return null;
  const verified = Boolean(shop.customDomainVerifiedAt);
  return {
    name: shop.customDomain,
    apex: isApexDomain(shop.customDomain),
    verified,
    verifiedAt: shop.customDomainVerifiedAt,
    live: verified && allowed,
    records: dnsRecords(shop.customDomain, { ...target, token: domainToken(shop.id, shop.customDomain) }),
  };
}

function payload({ shop, owned, allowed }, target, extra = {}) {
  return { enabled: true, allowed, owned, target, domain: domainView(shop, target, allowed), ...extra };
}

function guard(ctx) {
  if (!ctx.owned) return fail(NOT_OWNER, 403);
  if (!ctx.allowed) return fail(PRO_ONLY, 403);
  return null;
}

export async function GET(request, { params }) {
  if (!customDomainsEnabled()) return ok({ enabled: false });
  const ctx = await context(params);
  if (ctx.error) return ctx.error;
  return ok(payload(ctx, await proxyTarget()));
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
        message: "This domain is connected to another quickshop store. If the domain is yours, add the TXT record below, wait a few minutes, then add the domain again.",
        record: { type: "TXT", host: txtHost(domain), value: mine },
      },
      { status: 409 }
    ),
  };
}

export async function PUT(request, { params }) {
  if (!customDomainsEnabled()) return fail("Not found", 404);
  const ctx = await context(params);
  if (ctx.error) return ctx.error;
  const refused = guard(ctx);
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
  if (domain === ctx.shop.customDomain) return ok(payload(ctx, target));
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
        select: SELECT,
      });
    });
  } catch (err) {
    if (err?.code === "P2002") return fail("This domain is connected to another quickshop store", 409);
    throw err;
  }
  forgetDomain(ctx.shop.customDomain);
  forgetDomain(domain);
  return ok(payload({ ...ctx, shop }, target));
}

export async function POST(request, { params }) {
  if (!customDomainsEnabled()) return fail("Not found", 404);
  const ctx = await context(params);
  if (ctx.error) return ctx.error;
  const refused = guard(ctx);
  if (refused) return refused;
  if (!ctx.shop.customDomain) return fail("Add a domain first");

  const limit = await rateLimit(`custom-domain:check:${ctx.user.id}`, 12, 60);
  if (!limit.ok) return tooMany(limit.retryAfter);

  const target = await proxyTarget();
  const domain = ctx.shop.customDomain;
  const check = await checkDomainDns(domain, { ...target, token: domainToken(ctx.shop.id, domain) });

  let shop = ctx.shop;
  if (check.ok && !shop.customDomainVerifiedAt) {
    const updated = await prisma.shop.updateMany({
      where: { id: shop.id, customDomain: domain },
      data: { customDomainVerifiedAt: new Date() },
    });
    if (updated.count) shop = await prisma.shop.findUnique({ where: { id: shop.id }, select: SELECT });
    forgetDomain(domain);
  }
  return ok(payload({ ...ctx, shop }, target, { check }));
}

export async function DELETE(request, { params }) {
  const ctx = await context(params);
  if (ctx.error) return ctx.error;
  if (!ctx.owned) return fail(NOT_OWNER, 403);
  const shop = await prisma.shop.update({
    where: { id: ctx.shop.id },
    data: { customDomain: null, customDomainVerifiedAt: null },
    select: SELECT,
  });
  forgetDomain(ctx.shop.customDomain);
  if (!customDomainsEnabled()) return ok({ enabled: false });
  return ok(payload({ ...ctx, shop }, await proxyTarget()));
}
