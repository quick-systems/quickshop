import { prisma } from "@/lib/prisma";
import { PLAN_FIELDS, planOf } from "@/lib/plans";
import { requireUser, requireShop, fail } from "@/lib/api";
import { resolveStoreTheme } from "@/lib/storefront-theme";
import { hasPalette } from "@/lib/theme-schema";

export const SHOP_FIELDS = { id: true, ownerId: true, theme: true, themePalette: true, appearance: true, owner: { select: { ...PLAN_FIELDS } } };

/** The signed-in user's shop and the theme it shows, before the palette and look settings. */
export async function lookContext(params, { owner = false } = {}) {
  const { user, error } = await requireUser();
  if (error) return { error };
  const { id } = await params;
  const shop = await requireShop(id, user.id, SHOP_FIELDS);
  if (!shop) return { error: fail("Unknown shop", 404) };
  if (owner && shop.ownerId !== user.id) return { error: fail("Only the shop owner can change the look", 403) };
  const row = shop.theme ? await prisma.theme.findUnique({ where: { id: shop.theme }, select: { id: true, data: true, proOnly: true } }) : null;
  const plan = planOf(shop.owner);
  const resolved = resolveStoreTheme(row, plan, null);
  return { user, shop, row, plan, base: resolved.theme, applied: resolved.applied, reason: resolved.reason };
}

/** "default", null and unknown ids all mean the theme's own colors. */
export function paletteId(base, value) {
  if (typeof value !== "string") return null;
  const id = value.trim().slice(0, 24);
  return id && id !== "default" && hasPalette(base, id) ? id : null;
}
