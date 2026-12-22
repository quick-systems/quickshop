import { randomBytes } from "node:crypto";

import { msg } from "@/lib/msg";
import { prisma } from "@/lib/prisma";
import { DEFAULT_ROLE, ROLES } from "@/lib/shop-role-names";
import { getBaseUrl } from "@/lib/stripe";

const DISCORD_ME_URL = "https://discord.com/api/v10/users/@me";

export const INVITE_TTL_DAYS = 7;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME_RE = /^[a-z0-9._]{2,32}$/;

export function looksLikeEmail(value) {
  return EMAIL_RE.test(String(value ?? "").trim());
}

export function uniqueDiscordUsername(profile) {
  if (typeof profile?.username !== "string" || !profile.username) return null;
  const discriminator = profile.discriminator;
  if (discriminator != null && String(discriminator) !== "0") return null;
  return profile.username.toLowerCase();
}

export function normalizeDiscordUsername(value) {
  const raw = String(value ?? "").trim().replace(/^@/, "").split("#")[0].toLowerCase();
  return USERNAME_RE.test(raw) ? raw : null;
}

export function parseInviteIdentifier(value) {
  const typed = String(value ?? "").trim();
  if (!typed) return { error: "Enter an email address or a Discord username" };

  if (typed.includes("@") && !typed.startsWith("@")) {
    if (!looksLikeEmail(typed)) return { error: "That does not look like an email address" };
    return { email: typed.toLowerCase(), discordUsername: null };
  }

  const username = normalizeDiscordUsername(typed);
  if (!username) {
    return { error: "Use an email address, or a Discord username - not a display name" };
  }
  return { email: null, discordUsername: username };
}

export function findInvitedUser({ email, discordUsername }) {
  if (email) {
    return prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
      select: { id: true, name: true, email: true, image: true },
    });
  }
  return prisma.user
    .findMany({
      where: { discordUsername },
      select: { id: true, name: true, email: true, image: true },
      take: 2,
    })
    .then((matches) => (matches.length === 1 ? matches[0] : null));
}

export async function discordAccountId(userId) {
  if (!userId) return null;
  const account = await prisma.account.findFirst({
    where: { userId, provider: "discord" },
    select: { providerAccountId: true },
  });
  return account?.providerAccountId ?? null;
}

export async function soleUsernameHolder(discordUsername, userId) {
  if (!discordUsername || !userId) return false;
  const others = await prisma.user.findMany({
    where: { discordUsername, id: { not: userId } },
    select: { id: true },
    take: 1,
  });
  return others.length === 0;
}

export async function currentDiscordIdentity(userId) {
  const account = await prisma.account.findFirst({
    where: { userId, provider: "discord" },
    select: { providerAccountId: true, access_token: true },
  });
  if (!account?.access_token) return null;

  try {
    const res = await fetch(DISCORD_ME_URL, {
      headers: { Authorization: `Bearer ${account.access_token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const me = await res.json();
    if (String(me?.id ?? "") !== account.providerAccountId) return null;
    const username = uniqueDiscordUsername(me);
    if (!username) return null;
    return { id: account.providerAccountId, username };
  } catch {
    return null;
  }
}

export function inviteIsFor(invite, user, discordIdentity = null) {
  if (invite.email) {
    return String(user.email ?? "").toLowerCase() === invite.email.toLowerCase();
  }
  if (invite.discordUsername) {
    if (!discordIdentity?.username || discordIdentity.username !== invite.discordUsername) return false;
    return !invite.discordUserId || discordIdentity.id === invite.discordUserId;
  }
  return false;
}

// The role an invitation grants rides on its token as a ".role" suffix (shop_invites has no role column). The
// server writes the token and looks it up by exact match, so changing the suffix in a link only breaks the link.
export function newInviteToken(role = DEFAULT_ROLE) {
  const token = randomBytes(32).toString("hex");
  return role && role !== DEFAULT_ROLE && ROLES.includes(role) ? `${token}.${role}` : token;
}

/** The role an invitation grants, read from its token; plain tokens (and every older invite) give manager. */
export function inviteRole(token) {
  const suffix = String(token ?? "").split(".")[1];
  return ROLES.includes(suffix) ? suffix : DEFAULT_ROLE;
}

/**
 * Serializes seat changes of one store (new invites, accepted invites) so two of them cannot both take the
 * last free seat. Call inside a transaction; the lock is released when it ends.
 */
export function lockSeats(tx, shopId) {
  return tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quickshop:seats:${shopId}`}))`;
}

/** The message the invitee sees when the store has no free seat when they accept. The invite stays usable. */
export const SEATS_FULL = msg("This store has no free team seat right now. Ask the owner to free a seat or change their plan, then open this link again.");

export function inviteLink(token) {
  return `${getBaseUrl()}/app/invite/${token}`;
}

export function inviteLabel(invite) {
  return invite.email || (invite.discordUsername ? `@${invite.discordUsername}` : "someone");
}
