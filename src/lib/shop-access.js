import { prisma } from "@/lib/prisma";

/**
 * Who may manage a shop.
 *
 * A shop has one owner and any number of members the owner invited (see
 * `ShopMember`). Both manage the shop itself; only the owner may delete it,
 * change the team, or read the money out of it, because the payouts and the
 * plan belong to their account rather than to the shop.
 *
 * Every shop-scoped query goes through one of these helpers rather than
 * spelling out `ownerId` inline. A route that forgets the member half quietly
 * locks a legitimate member out; a route that forgets the owner half quietly
 * hands the shop to anyone. Keeping the predicate in one place means neither
 * can drift from the other.
 */

/** Prisma `where` for the shops a user may manage. */
export function shopAccessWhere(userId) {
  return { OR: [{ ownerId: userId }, { members: { some: { userId } } }] };
}

/** The same rule for a model that has a `shop` relation (orders, products...). */
export function shopScopedWhere(userId) {
  return { shop: shopAccessWhere(userId) };
}

/** Loads a shop the user may manage, or null. */
export function findManageableShop(shopId, userId, select) {
  return prisma.shop.findFirst({
    where: { id: shopId, ...shopAccessWhere(userId) },
    select: select ?? { id: true, name: true, currency: true },
  });
}

/** Loads a shop only when the user owns it outright, or null. */
export function findOwnedShop(shopId, userId, select) {
  return prisma.shop.findFirst({
    where: { id: shopId, ownerId: userId },
    select: select ?? { id: true, name: true, currency: true },
  });
}

/**
 * The plan that governs a shop.
 *
 * Pro is bought by a person, not by a shop, and what it unlocks (deeper
 * analytics, gated themes) is a property of the shop it is spent on. Reading
 * the caller's plan instead would let a Pro member unlock a Basic owner's shop,
 * and would strip a Pro owner's shop of its features the moment a Basic member
 * opened the page. The owner's plan answers both.
 */
export async function shopOwnerPlan(shopId) {
  const shop = await prisma.shop.findUnique({
    where: { id: shopId },
    select: { owner: { select: { accountType: true } } },
  });
  return shop?.owner?.accountType ?? "BASIC";
}
