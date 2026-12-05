import { after } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireUser, requireShop, requireOwnedShop, ok, fail } from "@/lib/api";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { sendMail, isMailConfigured } from "@/lib/mail";
import { renderShopInvite } from "@/lib/email-templates";
import {
  INVITE_TTL_DAYS,
  discordAccountId,
  findInvitedUser,
  inviteLabel,
  inviteLink,
  newInviteToken,
  parseInviteIdentifier,
} from "@/lib/shop-invites";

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
      link: isOwner ? inviteLink(invite.token) : undefined,
    })),
    isOwner,
  });
}

export async function POST(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const shop = await requireOwnedShop(id, user.id, { id: true, name: true });
  if (!shop) return fail("Unknown shop", 404);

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
      discordUserId: parsed.discordUsername && invited ? await discordAccountId(invited.id) : null,
      token,
      invitedById: user.id,
      expiresAt: new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000),
    },
    select: { id: true, email: true, discordUsername: true, createdAt: true, expiresAt: true },
  });

  const mail = (to) =>
    sendMail({
      to,
      subject: `You have been invited to manage ${shop.name} on quickshop`,
      html: renderShopInvite({
        shopName: shop.name,
        inviterName: user.name,
        link: inviteLink(token),
        expiresInDays: INVITE_TTL_DAYS,
      }),
    });

  let emailed = null;
  if (parsed.email) {
    emailed = false;
    if (isMailConfigured()) {
      try {
        await mail(parsed.email);
        emailed = true;
      } catch (mailError) {
        console.error("shop invite email failed:", mailError);
      }
    }
  } else if (invited?.email && isMailConfigured()) {
    after(() => mail(invited.email).catch((mailError) => console.error("shop invite email failed:", mailError)));
  }

  return ok(
    {
      invite: { ...invite, label: inviteLabel(invite), link: inviteLink(token) },
      emailed,
    },
    { status: 201 }
  );
}
