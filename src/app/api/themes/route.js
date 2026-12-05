import { prisma } from "@/lib/prisma";
import { requireUser, ok } from "@/lib/api";
import { shopAccessWhere } from "@/lib/shop-access";
import { THEME_ROW_SELECT, isListed, publicTheme } from "@/lib/theme-public";

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;

  const [rows, shops] = await Promise.all([
    prisma.theme.findMany({ orderBy: { name: "asc" }, select: THEME_ROW_SELECT }),
    prisma.shop.findMany({ where: shopAccessWhere(user.id), select: { theme: true } }),
  ]);
  const inUse = new Set(shops.map((shop) => shop.theme).filter(Boolean));
  const themes = rows
    .filter((row) => isListed(row) || inUse.has(row.id))
    .map((row) => publicTheme(row, user.accountType));

  return ok({ themes });
}
