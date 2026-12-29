// Team role names and what each role may do, with no server imports so dashboard pages can show them too.
// The server checks (shopRole, shopForCapability) live in src/lib/shop-roles.js, which re-exports all of this.
import { msg } from "@/lib/msg";

export const ROLES = Object.freeze(["manager", "editor", "support", "viewer"]);
export const DEFAULT_ROLE = "manager";

export const ROLE_LABELS = Object.freeze({
  owner: msg("Owner"),
  manager: msg("Manager"),
  editor: msg("Editor"),
  support: msg("Support"),
  viewer: msg("Viewer"),
});

export const ROLE_DESCRIPTIONS = Object.freeze({
  manager: msg("Products and their console commands, codes, orders and refunds"),
  editor: msg("Products and their console commands, categories and discount codes"),
  support: msg("Orders and deliveries, no refunds"),
  viewer: msg("Can look, cannot change anything"),
});

// catalog: products, categories, discount codes, vouchers. orders: see orders and buyers. refunds: refund orders.
// deliveries: requeue or mark deliveries. reports: sales charts, reports and exports. storefront: widgets and
// store texts (look, theme, domain and the team itself stay with the owner).
const CAPABILITIES = Object.freeze({
  manager: ["catalog", "orders", "refunds", "deliveries", "reports", "storefront"],
  editor: ["catalog", "orders", "reports"],
  support: ["orders", "deliveries"],
  viewer: ["orders", "reports"],
});

export const CAPABILITY_NAMES = Object.freeze(["catalog", "orders", "refunds", "deliveries", "reports", "storefront"]);

/** A stored role as one of ROLES; anything unknown reads as the default, which matches access before roles. */
export const roleOf = (value) => (ROLES.includes(value) ? value : DEFAULT_ROLE);

/** Whether a role ("owner" or one of ROLES) may do something from CAPABILITY_NAMES. */
export function roleCan(role, capability) {
  if (role === "owner") return true;
  if (!role) return false;
  return CAPABILITIES[roleOf(role)].includes(capability);
}

/** The member roles that may do capability; the owner always may. */
export const rolesWith = (capability) => ROLES.filter((role) => CAPABILITIES[role].includes(capability));

/**
 * A Prisma shop filter for the stores where userId may do capability: the ones they own, and the ones whose
 * team they are on with a role that allows it. A null or unknown stored role reads as manager, as in roleOf.
 */
export function shopCapabilityWhere(userId, capability) {
  const allowed = rolesWith(capability);
  const refused = ROLES.filter((role) => !allowed.includes(role));
  let role;
  if (!refused.length) role = {};
  else if (allowed.includes(DEFAULT_ROLE)) role = { OR: [{ role: null }, { role: { notIn: refused } }] };
  else role = { role: { in: allowed } };
  if (!allowed.length) return { ownerId: userId };
  return { OR: [{ ownerId: userId }, { members: { some: { userId, ...role } } }] };
}

/** Buyer emails are personal data: only the owner and managers see them. */
export const seesBuyerEmail = (role) => role === "owner" || (Boolean(role) && roleOf(role) === DEFAULT_ROLE);

/** A role the owner may pick without advancedRoles: manager, the access every member had before roles. */
export const roleNeedsNetwork = (role) => roleOf(role) !== DEFAULT_ROLE;
