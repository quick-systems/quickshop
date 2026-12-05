import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { shopAccessWhere } from "@/lib/shop-access";
import { THEME_ROW_SELECT, isOffered, publicTheme } from "@/lib/theme-public";

export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const theme = await prisma.theme.findUnique({ where: { id }, select: THEME_ROW_SELECT });
  if (!theme) return fail("Unknown theme", 404);

  if (!isOffered(theme)) {
    const using = await prisma.shop.count({ where: { theme: id, ...shopAccessWhere(user.id) } });
    if (!using) return fail("Unknown theme", 404);
  }

  return ok({ theme: publicTheme(theme, user.accountType) });
}
