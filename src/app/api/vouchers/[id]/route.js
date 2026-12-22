import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { shopScopedWhere } from "@/lib/shop-access";
import { ROLE_DENIED, roleCan, shopRole } from "@/lib/shop-roles";

export async function DELETE(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const voucher = await prisma.voucher.findFirst({
    where: { id, ...shopScopedWhere(user.id) },
    select: { id: true, shopId: true },
  });
  if (!voucher) return fail("Unknown voucher", 404);
  if (!roleCan(await shopRole(voucher.shopId, user.id), "catalog")) return fail(ROLE_DENIED, 403);

  await prisma.voucher.delete({ where: { id } });
  return ok({ deleted: true });
}
