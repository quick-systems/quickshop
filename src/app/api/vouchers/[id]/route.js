import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";

/** Deletes a voucher, once the caller is confirmed to own its shop. */
export async function DELETE(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const voucher = await prisma.voucher.findFirst({
    where: { id, shop: { ownerId: user.id } },
    select: { id: true },
  });
  if (!voucher) return fail("Unknown voucher", 404);

  await prisma.voucher.delete({ where: { id } });
  return ok({ deleted: true });
}
