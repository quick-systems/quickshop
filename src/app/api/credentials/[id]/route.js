import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";

/** Replaces credentials/delete.php, scoped to the owner. */
export async function DELETE(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const credential = await prisma.credential.findFirst({
    where: { id, userId: user.id },
    select: { id: true },
  });
  if (!credential) return fail("Unknown credential", 404);

  await prisma.credential.delete({ where: { id } });
  return ok({ deleted: true });
}
