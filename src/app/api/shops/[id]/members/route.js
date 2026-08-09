import { prisma } from "@/lib/prisma";
import { requireUser, requireShop, requireOwnedShop, ok, fail } from "@/lib/api";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { sendMail, isMailConfigured } from "@/lib/mail";
import { renderShopInvite } from "@/lib/email-templates";
import {
  INVITE_TTL_DAYS,
  findInvitedUser,
  inviteLabel,
  inviteLink,
  newInviteToken,
  parseInviteIdentifier,
} from "@/lib/shop-invites";

/**
 * A shop's team: its owner, the people invited onto it, and invitations still
 * outstanding.
 *
 * Readable by anyone who manages the shop, so a member can see who else is on
 * it. Only the owner can change it, which is why POST re-checks ownership
 * rather than reusing the read's result.
 */
export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const shop = await requireShop(id, user.id, {
    id: true,
    name: true,
    ownerId: true,
    owner: { select: { id: true, name: true, email: true, image: true } },
  });
  if (!shop) return fail("Unknown shop", 404);

  const isOwner = shop.ownerId === user.id;

  const [members, invites] = await Promise.all([
    prisma.shopMember.findMany({
      where: { shopId: id },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        createdAt: true,
        user: { select: { id: true, name: true, email: true, image: true } },
      },
    }),
    prisma.shopInvite.findMany({
      where: { shopId: id, acceptedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "asc" },
      select: { id: true, email: true, discordUsername: true, token: true, createdAt: true, expiresAt: true },
    }),
  ]);

  return ok({
    owner: { ...shop.owner, isYou: shop.owner.id === user.id },
    members: members.map((m) => ({
      id: m.id,
      since: m.createdAt,
      isYou: m.user.id === user.id,
      name: m.user.name,
      email: m.user.email,
      image: m.user.image,
    })),
    invites: invites.map((invite) => ({
      id: invite.id,
      label: inviteLabel(invite),
      email: invite.email,
      discordUsername: invite.discordUsername,
      createdAt: invite.createdAt,
      expiresAt: invite.expiresAt,
      // The token IS the invitation, so it only goes back to the person who is
      // allowed to hand it out - and only so they can share the link by hand
      // when there was no address to email it to.
      link: isOwner ? inviteLink(invite.token) : undefined,
    })),
    isOwner,
  });
}

/** Invites someone onto the shop, by email address or Discord username. */
export async function POST(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const shop = await requireOwnedShop(id, user.id, { id: true, name: true });
  if (!shop) return fail("Unknown shop", 404);

  // An invite sends mail to an address the sender chooses, so it is capped.
  const limit = await rateLimit(`shop-invite:${user.id}`, 20, 3600);
  if (!limit.ok) return tooMany(limit.retryAfter);

  let body;
  try {
    body = await request.json();
  } catch {
    return fail("Body must be JSON");
  }

  const parsed = parseInviteIdentifier(body?.identifier);
  if (parsed.error) return fail(parsed.error);

  const invited = await findInvitedUser(parsed);

  if (invited?.id === user.id) return fail("You already own this shop");
  if (invited) {
    const already = await prisma.shopMember.findUnique({
      where: { shopId_userId: { shopId: id, userId: invited.id } },
      select: { id: true },
    });
    if (already) return fail("They already manage this shop", 409);
  }

  // Inviting the same person twice replaces the outstanding invitation rather
  // than stacking a second one: the owner meant "send it again", and two live
  // tokens for one seat is a leak waiting to happen.
  await prisma.shopInvite.deleteMany({
    where: {
      shopId: id,
      acceptedAt: null,
      ...(parsed.email ? { email: parsed.email } : { discordUsername: parsed.discordUsername }),
    },
  });

  const token = newInviteToken();
  const invite = await prisma.shopInvite.create({
    data: {
      shopId: id,
      email: parsed.email,
      discordUsername: parsed.discordUsername,
      token,
      invitedById: user.id,
      expiresAt: new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000),
    },
    select: { id: true, email: true, discordUsername: true, createdAt: true, expiresAt: true },
  });

  // Where to send it: an email invite goes to that address; a Discord invite
  // can only be emailed if that handle already belongs to an account here.
  const to = parsed.email || invited?.email || null;
  let emailed = false;

  if (to && isMailConfigured()) {
    try {
      await sendMail({
        to,
        subject: `You have been invited to manage ${shop.name} on quickshop`,
        html: renderShopInvite({
          shopName: shop.name,
          inviterName: user.name,
          link: inviteLink(token),
          expiresInDays: INVITE_TTL_DAYS,
        }),
      });
      emailed = true;
    } catch (mailError) {
      // The invitation is real whether or not the mail went out, and the owner
      // gets the link back to pass on by hand.
      console.error("shop invite email failed:", mailError);
    }
  }

  return ok(
    {
      invite: { ...invite, label: inviteLabel(invite), link: inviteLink(token) },
      emailed,
      // So the UI can say "we could not email them, send this link yourself"
      // instead of implying an email that never left.
      knownUser: Boolean(invited),
    },
    { status: 201 }
  );
}
