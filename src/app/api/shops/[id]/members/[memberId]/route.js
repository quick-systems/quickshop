import { prisma } from "@/lib/prisma";
import { requireUser, requireShop, ok, fail } from "@/lib/api";
import { sendMail, isMailConfigured } from "@/lib/mail";
import { renderAccessRemoved } from "@/lib/email-templates";
import { featureCheck, planDenied, shopOwner } from "@/lib/entitlements";
import { DEFAULT_ROLE, ROLES, roleNeedsNetwork, roleOf } from "@/lib/shop-roles";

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

  if (!isSelf && member.user?.email && isMailConfigured()) {
    sendMail({
      to: member.user.email,
      subject: `Your access to ${shop.name} has been removed`,
      html: renderAccessRemoved({ shopName: shop.name }),
    }).catch((e) => console.error("member removal email failed:", e));
  }

  return ok({ removed: true, left: isSelf });
}

// The owner sets what one member may do. Manager is always allowed (it is the access members had before roles);
// the narrower roles come with Network. A role saved on Network stays after a downgrade and can still be set
// back to manager, so the seller is never stuck with it.
export async function PATCH(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id, memberId } = await params;
  const shop = await requireShop(id, user.id, { id: true, ownerId: true });
  if (!shop) return fail("Unknown shop", 404);
  if (shop.ownerId !== user.id) return fail("Only the shop owner can change roles", 403);

  const body = await request.json().catch(() => null);
  const role = body?.role;
  if (!ROLES.includes(role)) return fail("Pick a role from the list");

  const member = await prisma.shopMember.findFirst({ where: { id: memberId, shopId: id }, select: { id: true, role: true } });
  if (!member) return fail("Unknown member", 404);

  if (roleNeedsNetwork(role) && roleOf(member.role) !== role) {
    const denied = featureCheck(await shopOwner(id), "advancedRoles");
    if (denied) return planDenied(denied);
  }

  // Manager is stored as null, the same as a membership from before roles.
  await prisma.shopMember.update({ where: { id: member.id }, data: { role: role === DEFAULT_ROLE ? null : role } });
  return ok({ member: { id: member.id, role } });
}
