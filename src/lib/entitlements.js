// Server-side plan checks. Every API route that adds a limited resource or uses a paid feature goes through
// here, so a plan decision never depends on what the browser sends. The numbers live in src/lib/plans.js.
// Responses use the standard Response.json, so route tests can load this module without Next.js.
import { prisma } from "@/lib/prisma";
import { PLAN_FIELDS, enforcedLimit, planAllows, planCatalog, planForFeature, planForLimit, planLimit, planOf } from "@/lib/plans";

const LIMIT_NAMES = {
  shops: ["store", "stores"],
  serversPerShop: ["server in this store", "servers in this store"],
  activeProductsPerShop: ["visible product in this store", "visible products in this store"],
  teamMembers: ["team member in this store", "team members in this store"],
};

const limitName = (key, count) => {
  const [one, other] = LIMIT_NAMES[key] ?? ["item", "items"];
  return Number(count) === 1 ? one : other;
};

const FEATURE_NAMES = {
  premiumThemes: "Premium themes",
  customDomain: "A custom domain",
  advancedAppearance: "Advanced store appearance",
  customCss: "Custom CSS",
  advancedProducts: "Variants and bundles",
  scheduledPromotions: "Scheduled sales",
  advancedCoupons: "Advanced discount code rules",
  advancedAnalytics: "Advanced reports",
  exports: "CSV exports",
  branding: "Branding controls",
  apiAccess: "API access",
  advancedRoles: "Team roles",
  networkManagement: "Network management",
  prioritySupport: "Priority support",
};

/** The owner row a plan check needs, from a shop id. Null when the shop is gone. */
export async function shopOwner(shopId, db = prisma) {
  const shop = await db.shop.findUnique({ where: { id: shopId }, select: { ownerId: true, owner: { select: { ...PLAN_FIELDS } } } });
  return shop?.owner ?? null;
}

/**
 * Whether one more of a resource fits. count is what exists now. Anything over the limit that already exists
 * (kept from a bigger plan, or from before a limit) stays: this only refuses adding more.
 */
export function limitCheck(owner, key, count) {
  const plan = planOf(owner);
  const limit = enforcedLimit(plan, key);
  if (count < limit) return null;
  const nominal = planLimit(plan, key);
  const upgrade = nominal == null ? null : planForLimit(key, count);
  return {
    code: "plan_limit",
    limit: key,
    max: limit,
    current: count,
    plan,
    upgrade: upgrade && upgrade !== plan ? upgrade : null,
  };
}

/** Null when the plan includes the feature, else what the upgrade message needs. */
export function featureCheck(owner, feature) {
  const plan = planOf(owner);
  if (planAllows(plan, feature)) return null;
  return { code: "plan_feature", feature, plan, upgrade: planForFeature(feature) };
}

export function planMessage(denial) {
  const catalog = planCatalog();
  const current = catalog[denial.plan]?.name ?? "Free";
  const target = denial.upgrade ? catalog[denial.upgrade]?.name : null;
  if (denial.code === "plan_feature") {
    const name = FEATURE_NAMES[denial.feature] ?? "This feature";
    return target ? `${name} comes with ${target}. Your plan is ${current}.` : `${name} is not part of your plan.`;
  }
  const what = limitName(denial.limit, denial.max);
  if (!target) return `You have reached the fair-use limit of ${denial.max} ${what}. Contact support if you need more.`;
  return `${current} includes up to ${denial.max} ${what}. ${target} raises the limit. Everything you already have keeps working.`;
}

/** The 403 an API route returns for a plan denial; the dashboard reads code, limit or feature and upgrade. */
export function planDenied(denial) {
  return Response.json({ error: true, message: planMessage(denial), ...denial }, { status: 403 });
}

/** Counts the distinct game servers a store routes to: the internal addresses set on its server modes. */
export async function serverCount(shopId, db = prisma, exceptCategoryId = null) {
  const rows = await db.category.findMany({
    where: { shopId, internalIp: { not: null }, ...(exceptCategoryId ? { id: { not: exceptCategoryId } } : {}) },
    select: { internalIp: true },
  });
  return new Set(rows.map((row) => String(row.internalIp).trim().toLowerCase()).filter(Boolean)).size;
}

/** Whether a store already routes to this address, so setting it again adds no server. */
export async function routesTo(shopId, address, db = prisma, exceptCategoryId = null) {
  const wanted = String(address ?? "").trim().toLowerCase();
  if (!wanted) return true;
  const rows = await db.category.findMany({
    where: { shopId, internalIp: { not: null }, ...(exceptCategoryId ? { id: { not: exceptCategoryId } } : {}) },
    select: { internalIp: true },
  });
  return rows.some((row) => String(row.internalIp).trim().toLowerCase() === wanted);
}

export const activeProductCount = (shopId, db = prisma) => db.product.count({ where: { shopId, hidden: false } });

/** Members plus invites still waiting, so pending invites cannot pass the seat limit together. */
export async function seatCount(shopId, db = prisma, now = new Date()) {
  const [members, invites] = await Promise.all([
    db.shopMember.count({ where: { shopId } }),
    db.shopInvite.count({ where: { shopId, acceptedAt: null, expiresAt: { gt: now } } }),
  ]);
  return members + invites;
}

/** The plan facts the dashboard shows for one store: limits, what is used, and features. */
export async function shopEntitlements(shopId, owner, db = prisma) {
  const plan = planOf(owner);
  const catalog = planCatalog()[plan];
  const [products, servers, members] = await Promise.all([
    activeProductCount(shopId, db),
    serverCount(shopId, db),
    db.shopMember.count({ where: { shopId } }),
  ]);
  return {
    plan,
    features: catalog.features,
    limits: {
      activeProductsPerShop: { used: products, max: planLimit(plan, "activeProductsPerShop") },
      serversPerShop: { used: servers, max: planLimit(plan, "serversPerShop") },
      teamMembers: { used: members, max: planLimit(plan, "teamMembers") },
    },
  };
}
