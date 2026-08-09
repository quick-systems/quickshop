import { prisma } from "@/lib/prisma";
import { requireUser, requireShop, ok, fail } from "@/lib/api";
import { sendMail, isMailConfigured } from "@/lib/mail";
import { renderAccessRemoved } from "@/lib/email-templates";

/**
 * Takes someone off a shop's team.
 *
 * Two people may do this: the owner, and the member themselves - leaving a shop
 * you were added to should not require asking. Everyone else gets the same 404
 * as a member id that does not exist.
 */
export async function DELETE(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id, memberId } = await params;
  const shop = await requireShop(id, user.id, { id: true, name: true, ownerId: true });
  if (!shop) return fail("Unknown shop", 404);

  const member = await prisma.shopMember.findFirst({
    where: { id: memberId, shopId: id },
    select: { id: true, userId: true, user: { select: { email: true } } },
  });
  if (!member) return fail("Unknown member", 404);

  const isOwner = shop.ownerId === user.id;
  const isSelf = member.userId === user.id;
  if (!isOwner && !isSelf) return fail("Only the shop owner can remove other members", 403);

  await prisma.shopMember.delete({ where: { id: member.id } });

  // Losing access to a shop you were working in should not be silent. Nobody
  // needs telling that they left of their own accord.
  if (!isSelf && member.user?.email && isMailConfigured()) {
    sendMail({
      to: member.user.email,
      subject: `Your access to ${shop.name} has been removed`,
      html: renderAccessRemoved({ shopName: shop.name }),
    }).catch((e) => console.error("member removal email failed:", e));
  }

  return ok({ removed: true, left: isSelf });
}
