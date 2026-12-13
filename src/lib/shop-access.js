import { prisma } from "@/lib/prisma";
import { PLAN_FIELDS, planOf } from "@/lib/plans";

export function shopAccessWhere(userId) {
  return { OR: [{ ownerId: userId }, { members: { some: { userId } } }] };
}

export function shopScopedWhere(userId) {
  return { shop: shopAccessWhere(userId) };
}

export function findManageableShop(shopId, userId, select) {
  return prisma.shop.findFirst({
    where: { id: shopId, ...shopAccessWhere(userId) },
    select: select ?? { id: true, name: true, currency: true },
  });
}

export function findOwnedShop(shopId, userId, select) {
  return prisma.shop.findFirst({
    where: { id: shopId, ownerId: userId },
    select: select ?? { id: true, name: true, currency: true },
  });
}

export async function shopOwnerPlan(shopId) {
  const shop = await prisma.shop.findUnique({
    where: { id: shopId },
    select: { owner: { select: { ...PLAN_FIELDS } } },
  });
  return planOf(shop?.owner);
}
