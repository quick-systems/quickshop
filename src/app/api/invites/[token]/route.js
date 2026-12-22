import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { sendMail, isMailConfigured } from "@/lib/mail";
import { renderInviteAccepted } from "@/lib/email-templates";
import { getBaseUrl } from "@/lib/stripe";
import { limitCheck, shopOwner } from "@/lib/entitlements";
import { DEFAULT_ROLE } from "@/lib/shop-roles";
import { SEATS_FULL, currentDiscordIdentity, inviteIsFor, inviteLabel, inviteRole, lockSeats, soleUsernameHolder } from "@/lib/shop-invites";

export const dynamic = "force-dynamic";

function loadInvite(token) {
  return prisma.shopInvite.findUnique({
    where: { token },
    select: {
      id: true,
      shopId: true,
      email: true,
      discordUsername: true,
      discordUserId: true,
      acceptedAt: true,
      expiresAt: true,
      invitedById: true,
      shop: { select: { id: true, name: true, logo: true, ownerId: true } },
      invitedBy: { select: { name: true, email: true } },
    },
  });
}

export async function GET(request, { params }) {
  const { token } = await params;
  const invite = await loadInvite(token);

  if (!invite || invite.acceptedAt || invite.expiresAt < new Date()) {
    return fail("This invitation is no longer valid", 404);
  }

  return ok({
    invite: {
      shopId: invite.shop.id,
      shopName: invite.shop.name,
      shopLogo: invite.shop.logo,
      invitedBy: invite.invitedBy?.name ?? null,
      invitedWho: inviteLabel(invite),
      role: inviteRole(token),
      expiresAt: invite.expiresAt,
    },
  });
}

export async function POST(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { token } = await params;
  const invite = await loadInvite(token);

  if (!invite || invite.acceptedAt || invite.expiresAt < new Date()) {
    return fail("This invitation is no longer valid", 404);
  }

  const discordIdentity = invite.discordUsername ? await currentDiscordIdentity(user.id) : null;

  if (!inviteIsFor(invite, user, discordIdentity)) {
    if (invite.discordUsername && !discordIdentity) {
      return fail(
        "Sign out and sign in with Discord again, so we can match your username to this invitation",
        409
      );
    }
    return fail(
      invite.email
        ? `This invitation was sent to ${invite.email}. Sign in with that account to accept it.`
        : `This invitation was sent to @${invite.discordUsername}.`,
      403
    );
  }

  if (invite.discordUsername && !(await soleUsernameHolder(invite.discordUsername, user.id))) {
    return fail(
      "More than one account matches this Discord username. Ask the owner to invite you by email instead.",
      409
    );
  }

  if (invite.shop.ownerId === user.id) return fail("You already own this shop", 409);

  // Claim the invitation and add the member in one step, so an invitation revoked, used or expired
  // after it was read above never adds anyone. The seat check runs under the store's seat lock against the
  // owner's plan now: an owner who downgraded since sending it may have no seat left, and then the invitation
  // stays pending (it is not claimed) so it still works once a seat is free. Someone already on the team takes
  // no new seat.
  const role = inviteRole(token);
  const joined = await prisma.$transaction(async (tx) => {
    await lockSeats(tx, invite.shopId);
    const already = await tx.shopMember.findUnique({
      where: { shopId_userId: { shopId: invite.shopId, userId: user.id } },
      select: { id: true },
    });
    if (!already) {
      const members = await tx.shopMember.count({ where: { shopId: invite.shopId } });
      if (limitCheck(await shopOwner(invite.shopId, tx), "teamMembers", members)) return "full";
    }
    const now = new Date();
    const claimed = await tx.shopInvite.updateMany({
      where: { id: invite.id, acceptedAt: null, expiresAt: { gt: now } },
      data: { acceptedAt: now },
    });
    if (claimed.count !== 1) return false;
    await tx.shopMember.upsert({
      where: { shopId_userId: { shopId: invite.shopId, userId: user.id } },
      create: { shopId: invite.shopId, userId: user.id, invitedById: invite.invitedById, role: role === DEFAULT_ROLE ? null : role },
      update: {},
    });
    return true;
  });
  if (joined === "full") return fail(SEATS_FULL, 409);
  if (!joined) return fail("This invitation is no longer valid", 404);

  await prisma.shopInvite.deleteMany({
    where: {
      shopId: invite.shopId,
      acceptedAt: null,
      OR: [
        { email: { equals: user.email, mode: "insensitive" } },
        ...(discordIdentity ? [{ discordUsername: discordIdentity.username }] : []),
      ],
    },
  });

  if (invite.invitedBy?.email && isMailConfigured()) {
    sendMail({
      to: invite.invitedBy.email,
      subject: `${user.name || "Someone"} joined ${invite.shop.name}`,
      html: renderInviteAccepted({
        shopName: invite.shop.name,
        memberName: user.name || user.email,
        shopLink: `${getBaseUrl()}/app/shop/${invite.shopId}/team`,
      }),
    }).catch((e) => console.error("invite accepted email failed:", e));
  }

  return ok({ joined: true, shopId: invite.shopId, shopName: invite.shop.name });
}
