import { prisma } from "@/lib/prisma";
import { requireUser, requireOwnedShop, ok, fail } from "@/lib/api";

/** Revokes an invitation that has not been accepted yet. Owner only. */
export async function DELETE(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id, inviteId } = await params;
  if (!(await requireOwnedShop(id, user.id, { id: true }))) return fail("Unknown shop", 404);

  // Scoped to the shop, so an invite id from somewhere else cannot be revoked
  // through a shop this owner happens to own.
  const invite = await prisma.shopInvite.findFirst({
    where: { id: inviteId, shopId: id, acceptedAt: null },
    select: { id: true },
  });
  if (!invite) return fail("Unknown invitation", 404);

  await prisma.shopInvite.delete({ where: { id: invite.id } });
  return ok({ revoked: true });
}
