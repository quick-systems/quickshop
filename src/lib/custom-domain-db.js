import { prisma } from "@/lib/prisma";
import { customDomainPlans, customDomainsEnabled } from "@/lib/custom-domain-server";
import { planWhere } from "@/lib/plans";

const TTL_MS = 30_000;
const MAX_ENTRIES = 1000;
const cache = new Map();

export function servingShopWhere(domain, env = process.env, now = new Date()) {
  return {
    customDomain: domain,
    customDomainVerifiedAt: { not: null },
    onboardingCompleted: true,
    owner: { deletedAt: null, deletionRequestedAt: null, ...planWhere(customDomainPlans(env), now) },
  };
}

export async function servingShopId(domain, { fresh = false, env = process.env, now = Date.now() } = {}) {
  if (!domain || !customDomainsEnabled(env)) return null;
  const hit = cache.get(domain);
  if (!fresh && hit && hit.expires > now) return hit.id;
  const shop = await prisma.shop.findFirst({ where: servingShopWhere(domain, env), select: { id: true } });
  const id = shop?.id ?? null;
  cache.delete(domain);
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value);
  cache.set(domain, { id, expires: now + TTL_MS });
  return id;
}

export function forgetDomain(domain) {
  if (domain) cache.delete(domain);
}
