// Team roles. The owner can do everything. A member's role (shop_members.role) says what else they may do; null
// is "manager", the access every member had before roles existed, so old memberships keep working unchanged.
// Owners pick roles other than manager on the Network plan (advancedRoles). A role already set stays enforced
// after a downgrade, because it only ever narrows access.
import { msg } from "@/lib/msg";
import { prisma } from "@/lib/prisma";
import { roleCan, roleOf } from "@/lib/shop-role-names";

export {
  CAPABILITY_NAMES,
  DEFAULT_ROLE,
  ROLES,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  roleCan,
  roleNeedsNetwork,
  roleOf,
  rolesWith,
  seesBuyerEmail,
  shopCapabilityWhere,
} from "@/lib/shop-role-names";

/** The caller's role in a store: "owner", a member role, or null without access. */
export async function shopRole(shopId, userId, db = prisma) {
  const shop = await db.shop.findFirst({
    where: { id: shopId },
    select: { ownerId: true, members: { where: { userId }, select: { role: true }, take: 1 } },
  });
  if (!shop) return null;
  if (shop.ownerId === userId) return "owner";
  return shop.members.length ? roleOf(shop.members[0].role) : null;
}

/**
 * The store when the caller may do capability in it, with { shop, role }; { shop: null } when the store is not
 * theirs at all (answer 404), { shop, role, denied: true } when they are on the team but the role does not allow it
 * (answer 403 with ROLE_DENIED).
 */
export async function shopForCapability(shopId, userId, capability, select, db = prisma) {
  const role = await shopRole(shopId, userId, db);
  if (!role) return { shop: null, role: null };
  const shop = await db.shop.findUnique({ where: { id: shopId }, select: select ?? { id: true, name: true, currency: true } });
  if (!shop) return { shop: null, role: null };
  return roleCan(role, capability) ? { shop, role } : { shop, role, denied: true };
}

export const ROLE_DENIED = msg("Your role in this store does not allow this");
