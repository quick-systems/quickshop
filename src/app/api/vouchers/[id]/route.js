import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { shopScopedWhere } from "@/lib/shop-access";

/** Deletes a voucher, once the caller is confirmed to manage its shop. */
export async function DELETE(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const voucher = await prisma.voucher.findFirst({
    where: { id, ...shopScopedWhere(user.id) },
    select: { id: true },
  });
  if (!voucher) return fail("Unknown voucher", 404);

  await prisma.voucher.delete({ where: { id } });
  return ok({ deleted: true });
}
