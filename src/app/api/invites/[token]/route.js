import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { sendMail, isMailConfigured } from "@/lib/mail";
import { renderInviteAccepted } from "@/lib/email-templates";
import { getBaseUrl } from "@/lib/stripe";
import { inviteIsFor, inviteLabel } from "@/lib/shop-invites";

export const dynamic = "force-dynamic";

function loadInvite(token) {
  return prisma.shopInvite.findUnique({
    where: { token },
    select: {
      id: true,
      shopId: true,
      email: true,
      discordUsername: true,
      acceptedAt: true,
      expiresAt: true,
      invitedById: true,
      shop: { select: { id: true, name: true, logo: true, ownerId: true } },
      invitedBy: { select: { name: true, email: true } },
    },
  });
}

/**
 * What an invitation is for, so the accept page can show it before asking
 * anyone to sign in.
 *
 * Deliberately open: the token is 64 random hex characters and is the only way
 * to reach this, and requiring a session first would mean signing in to find
 * out what you are signing in for.
 */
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
      expiresAt: invite.expiresAt,
    },
  });
}

/** Accepts an invitation, as the account it was addressed to. */
export async function POST(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { token } = await params;
  const invite = await loadInvite(token);

  if (!invite || invite.acceptedAt || invite.expiresAt < new Date()) {
    return fail("This invitation is no longer valid", 404);
  }

  // The link alone is not enough. It was addressed to a person, and handing the
  // shop to whoever opened the URL would make a forwarded email a takeover.
  if (!inviteIsFor(invite, user)) {
    if (invite.discordUsername && !user.discordUsername) {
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

  if (invite.shop.ownerId === user.id) return fail("You already own this shop", 409);

  // Idempotent: a double-clicked button, or a second invite for a seat already
  // taken, must not fail and must not create a second membership.
  await prisma.shopMember.upsert({
    where: { shopId_userId: { shopId: invite.shopId, userId: user.id } },
    create: { shopId: invite.shopId, userId: user.id, invitedById: invite.invitedById },
    update: {},
  });

  await prisma.shopInvite.update({
    where: { id: invite.id },
    data: { acceptedAt: new Date() },
  });

  // Any other outstanding invitation to the same shop for this person is now
  // pointless, and a live token nobody needs is a token nobody is watching.
  await prisma.shopInvite.deleteMany({
    where: {
      shopId: invite.shopId,
      acceptedAt: null,
      OR: [
        { email: { equals: user.email, mode: "insensitive" } },
        ...(user.discordUsername ? [{ discordUsername: user.discordUsername }] : []),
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
