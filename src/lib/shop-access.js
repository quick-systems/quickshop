import { prisma } from "@/lib/prisma";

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

export async function shopOwnerPlan(shopId) {
  const shop = await prisma.shop.findUnique({
    where: { id: shopId },
    select: { owner: { select: { accountType: true } } },
  });
  return shop?.owner?.accountType ?? "BASIC";
}
