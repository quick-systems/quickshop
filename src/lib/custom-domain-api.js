import { isIP } from "node:net";

import { prisma } from "@/lib/prisma";
import { PLAN_FIELDS } from "@/lib/plans";
import { requireUser, fail } from "@/lib/api";
import { shopAccessWhere } from "@/lib/shop-access";
import { planAllowsCustomDomain, proxyHost, proxyIps } from "@/lib/custom-domain-server";
import { dnsHost, proxyAddresses, publicResolver } from "@/lib/custom-domain-dns";
import { domainZone } from "@/lib/custom-domain-zone";
import { UNKNOWN_PROVIDER } from "@/lib/dns-provider";
import { domainConnectConfig, domainConnectOffer } from "@/lib/domain-connect";

export const DOMAIN_SELECT = {
  id: true,
  ownerId: true,
  customDomain: true,
  customDomainVerifiedAt: true,
  owner: { select: { ...PLAN_FIELDS } },
};

const DNS_BUDGET_MS = 4000;

export async function domainContext(params) {
  const { user, error } = await requireUser();
  if (error) return { error };
  const { id } = await params;
  const shop = await prisma.shop.findFirst({ where: { id, ...shopAccessWhere(user.id) }, select: DOMAIN_SELECT });
  if (!shop) return { error: fail("Unknown shop", 404) };
  return { user, shop, owned: shop.ownerId === user.id, allowed: planAllowsCustomDomain(shop.owner) };
}

export function domainGuard(ctx) {
  if (!ctx.owned) return fail("Only the shop owner can change the custom domain", 403);
  if (!ctx.allowed) return fail("Custom domains come with the Pro and Network plans", 403);
  return null;
}

export async function proxyTarget() {
  const host = proxyHost();
  const ips = await proxyAddresses({ host, ips: proxyIps() }).catch(() => []);
  return { host, ips };
}

export function proxyIpv4(target) {
  return target.ips.find((ip) => isIP(ip) === 4) ?? null;
}

function withDeadline(promise, fallback) {
  let timer;
  const deadline = new Promise((resolve) => {
    timer = setTimeout(() => resolve(fallback), DNS_BUDGET_MS);
  });
  return Promise.race([promise.catch(() => fallback), deadline]).finally(() => clearTimeout(timer));
}

export async function domainDns(ctx, target) {
  const domain = ctx.shop.customDomain;
  if (!domain) return null;
  const { zone, host } = domainZone(domain);
  const resolver = publicResolver();
  const wantsOffer = ctx.owned && ctx.allowed && Boolean(domainConnectConfig()) && Boolean(host || proxyIpv4(target));
  const [found, candidate] = await Promise.all([
    withDeadline(dnsHost(zone, resolver), null),
    wantsOffer ? withDeadline(domainConnectOffer(zone, { apex: !host, resolver }), null) : null,
  ]);
  let provider = found?.provider ?? UNKNOWN_PROVIDER;
  const known = provider.id !== UNKNOWN_PROVIDER.id;
  const offer = candidate && (!known || candidate.provider.id === provider.id) ? candidate : null;
  if (!known && offer) provider = { ...offer.provider, proxy: offer.provider.id === "cloudflare" };
  return { zone, host, provider, nameservers: found?.nameservers.slice(0, 4) ?? [], offer };
}

export function dnsView(dns) {
  if (!dns) return null;
  const { offer, ...rest } = dns;
  return { ...rest, connect: offer ? { provider: offer.provider.name } : null };
}
