import { randomBytes } from "node:crypto";

import { prisma } from "@/lib/prisma";
import { getBaseUrl } from "@/lib/stripe";

/** How long an invitation stays open. */
export const INVITE_TTL_DAYS = 7;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Discord's current rules: 2-32 chars, lowercase letters, digits, _ and .
const USERNAME_RE = /^[a-z0-9._]{2,32}$/;

export function looksLikeEmail(value) {
  return EMAIL_RE.test(String(value ?? "").trim());
}

export function normalizeDiscordUsername(value) {
  const raw = String(value ?? "").trim().replace(/^@/, "").split("#")[0].toLowerCase();
  return USERNAME_RE.test(raw) ? raw : null;
}

/** Turns what the owner typed into the pair of columns an invite stores. */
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

/** The account an invite points at, if it exists yet. */
export function findInvitedUser({ email, discordUsername }) {
  if (email) {
    return prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
      select: { id: true, name: true, email: true, image: true },
    });
  }
  return prisma.user.findFirst({
    where: { discordUsername },
    select: { id: true, name: true, email: true, image: true },
  });
}

/** Whether a signed-in account is the person an invite was addressed to. */
export function inviteIsFor(invite, user) {
  if (invite.email) {
    return String(user.email ?? "").toLowerCase() === invite.email.toLowerCase();
  }
  if (invite.discordUsername) {
    return Boolean(user.discordUsername) && user.discordUsername === invite.discordUsername;
  }
  return false;
}

/** Unguessable, single use, and the whole of an invite link's authority. */
export function newInviteToken() {
  return randomBytes(32).toString("hex");
}

export function inviteLink(token) {
  return `${getBaseUrl()}/app/invite/${token}`;
}

/** What the owner typed, for showing an invite back to them. */
export function inviteLabel(invite) {
  return invite.email || (invite.discordUsername ? `@${invite.discordUsername}` : "someone");
}
