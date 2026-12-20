import { prisma } from "@/lib/prisma";
import { requireUser, requireOwnedShop, ok, fail } from "@/lib/api";

export async function DELETE(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id, inviteId } = await params;
  if (!(await requireOwnedShop(id, user.id, { id: true }))) return fail("Unknown shop", 404);

  const invite = await prisma.shopInvite.findFirst({
    where: { id: inviteId, shopId: id, acceptedAt: null },
    select: { id: true },
  });
  if (!invite) return fail("Unknown invitation", 404);

  // Only an invitation that is still unused is revoked; one accepted in the meantime stays accepted.
  const { count } = await prisma.shopInvite.deleteMany({ where: { id: invite.id, shopId: id, acceptedAt: null } });
  if (!count) return fail("This invitation was accepted in the meantime. Remove the member on the Team page instead.", 409);
  return ok({ revoked: true });
}
