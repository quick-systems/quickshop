import { after } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireUser, requireShop, requireOwnedShop, ok, fail } from "@/lib/api";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { sendMail, isMailConfigured } from "@/lib/mail";
import { renderShopInvite } from "@/lib/email-templates";
import { featureCheck, limitCheck, planDenied, seatCount, shopOwner } from "@/lib/entitlements";
import { PLAN_FIELDS, enforcedLimit, planAllows, planOf } from "@/lib/plans";
import { DEFAULT_ROLE, ROLES, roleNeedsNetwork, roleOf } from "@/lib/shop-roles";
import {
  INVITE_TTL_DAYS,
  discordAccountId,
  findInvitedUser,
  inviteLabel,
  inviteLink,
  inviteRole,
  lockSeats,
  newInviteToken,
  parseInviteIdentifier,
} from "@/lib/shop-invites";

// Teammates know each other by name. Someone else's address is for the owner, so the others see only what tells two
// invitations apart.
const maskEmail = (email) => (email ? email.replace(/^(.)[^@]*/, "$1***") : email);

export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const shop = await requireShop(id, user.id, {
    id: true,
    name: true,
    ownerId: true,
    owner: { select: { id: true, name: true, email: true, image: true, ...PLAN_FIELDS } },
  });
  if (!shop) return fail("Unknown shop", 404);

  const isOwner = shop.ownerId === user.id;
  const now = new Date();

  const [members, invites] = await Promise.all([
    prisma.shopMember.findMany({
      where: { shopId: id },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        role: true,
        createdAt: true,
        user: { select: { id: true, name: true, email: true, image: true } },
      },
    }),
    prisma.shopInvite.findMany({
      where: { shopId: id, acceptedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: "asc" },
      select: { id: true, email: true, discordUsername: true, token: true, createdAt: true, expiresAt: true },
    }),
  ]);

  const { accountType, grantedPlan, grantedPlanUntil, ...owner } = shop.owner;
  const plan = planOf({ accountType, grantedPlan, grantedPlanUntil });
  const me = members.find((m) => m.user.id === user.id);

  return ok({
    owner: { ...owner, email: isOwner ? owner.email : null, isYou: owner.id === user.id },
    members: members.map((m) => ({
      id: m.id,
      since: m.createdAt,
      isYou: m.user.id === user.id,
      name: m.user.name,
      email: isOwner || m.user.id === user.id ? m.user.email : null,
      image: m.user.image,
      role: roleOf(m.role),
    })),
    invites: invites.map((invite) => ({
      id: invite.id,
      label: inviteLabel(isOwner ? invite : { ...invite, email: maskEmail(invite.email) }),
      email: isOwner ? invite.email : maskEmail(invite.email),
      discordUsername: invite.discordUsername,
      createdAt: invite.createdAt,
      expiresAt: invite.expiresAt,
      role: inviteRole(invite.token),
      link: isOwner ? inviteLink(invite.token) : undefined,
    })),
    // Pending invites hold a seat until they are used, revoked or expire, so the meter counts them too.
    seats: { used: members.length + invites.length, members: members.length, invites: invites.length, max: enforcedLimit(plan, "teamMembers") },
    plan,
    roles: { available: ROLES, advanced: planAllows(plan, "advancedRoles") },
    myRole: isOwner ? "owner" : roleOf(me?.role),
    isOwner,
  });
}

// Thrown inside the invite transaction to undo it (the replaced invite comes back) when the seat check fails.
class SeatDenied extends Error {
  constructor(denial) {
    super("seat limit");
    this.denial = denial;
  }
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

  const role = body?.role == null || body.role === "" ? DEFAULT_ROLE : body.role;
  if (!ROLES.includes(role)) return fail("Pick a role from the list");
  if (roleNeedsNetwork(role)) {
    const denied = featureCheck(await shopOwner(id), "advancedRoles");
    if (denied) return planDenied(denied);
  }

  const invited = await findInvitedUser(parsed);

  if (invited?.id === user.id) return fail("You already own this shop");
  if (invited) {
    const already = await prisma.shopMember.findUnique({
      where: { shopId_userId: { shopId: id, userId: invited.id } },
      select: { id: true },
    });
    if (already) return fail("They already manage this shop", 409);
  }

  const token = newInviteToken(role);
  const discordUserId = parsed.discordUsername && invited ? await discordAccountId(invited.id) : null;

  // The seat check, the replaced invite and the new one happen under one lock per store, so two invites sent
  // at once (or an invite racing an acceptance) cannot both take the last seat. Re-inviting the same person
  // replaces their pending invite, so it does not need a second seat.
  let invite;
  try {
    invite = await prisma.$transaction(async (tx) => {
      await lockSeats(tx, id);
      await tx.shopInvite.deleteMany({
        where: {
          shopId: id,
          acceptedAt: null,
          ...(parsed.email ? { email: parsed.email } : { discordUsername: parsed.discordUsername }),
        },
      });
      const denial = limitCheck(await shopOwner(id, tx), "teamMembers", await seatCount(id, tx));
      if (denial) throw new SeatDenied(denial);
      return tx.shopInvite.create({
        data: {
          shopId: id,
          email: parsed.email,
          discordUsername: parsed.discordUsername,
          discordUserId,
          token,
          invitedById: user.id,
          expiresAt: new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000),
        },
        select: { id: true, email: true, discordUsername: true, createdAt: true, expiresAt: true },
      });
    });
  } catch (e) {
    if (e instanceof SeatDenied) return planDenied(e.denial);
    throw e;
  }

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
      invite: { ...invite, role, label: inviteLabel(invite), link: inviteLink(token) },
      emailed,
    },
    { status: 201 }
  );
}
