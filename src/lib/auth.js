import DiscordProvider from "next-auth/providers/discord";
import { PrismaAdapter } from "@next-auth/prisma-adapter";

import { prisma } from "@/lib/prisma";
import { effectivePlan } from "@/lib/plans";
import { sendMail, isMailConfigured } from "@/lib/mail";
import { renderWelcome } from "@/lib/email-templates";
import { getBaseUrl } from "@/lib/stripe";

function discordAvatarUrl(profile) {
  if (!profile) return null;

  if (typeof profile.image_url === "string") return profile.image_url;
  if (typeof profile.image === "string" && profile.image.startsWith("http")) return profile.image;
  if (!profile.id) return null;

  if (profile.avatar) {
    const extension = profile.avatar.startsWith("a_") ? "gif" : "png";
    return `https://cdn.discordapp.com/avatars/${profile.id}/${profile.avatar}.${extension}`;
  }

  const index = (BigInt(profile.id) >> 22n) % 6n;
  return `https://cdn.discordapp.com/embed/avatars/${index}.png`;
}

function uniqueDiscordUsername(profile) {
  if (typeof profile?.username !== "string" || !profile.username) return null;
  const discriminator = profile.discriminator;
  if (discriminator != null && String(discriminator) !== "0") return null;
  return profile.username.toLowerCase();
}

// NextAuth hands events.signIn the mapped profile, not Discord's, so the mapping carries everything quickshop keeps
// from it: the display name, the avatar and the unique username (null for a legacy name#1234 account).
export function discordProfile(profile) {
  return {
    id: profile.id,
    name: profile.global_name || profile.username,
    email: profile.email,
    image: discordAvatarUrl(profile),
    discordUsername: uniqueDiscordUsername(profile),
  };
}

export const accountClosed = (user) => Boolean(user?.deletedAt || user?.deletionRequestedAt);

export const normaliseEmail = (email) => (typeof email === "string" ? email.trim().toLowerCase() : "");

async function usersByEmail(email) {
  const normalised = normaliseEmail(email);
  if (!normalised) return [];
  const rows = await prisma.$queryRaw`
    SELECT "id" FROM "quicksystems"."users" WHERE lower(btrim("email")) = ${normalised} LIMIT 2`;
  return Array.isArray(rows) ? rows : [];
}

const DISCORD_AVATAR = /^https:\/\/cdn\.discordapp\.com\/avatars\/(\d{5,25})\//;

export function boundDiscordId(image) {
  const match = typeof image === "string" ? DISCORD_AVATAR.exec(image) : null;
  return match ? match[1] : null;
}

// A row nothing else has claimed: open, with no sign-in, no plugin key and no live session.
// With requireBound, the row must also carry this Discord id in its stored avatar URL, which only a
// sign-in by that Discord account writes. A matching email alone never adopts a row: Discord's
// verified flag proves the address today, not that the row was made by this person.
async function pristineUser(userId, providerAccountId, { requireBound = false } = {}) {
  if (!userId) return false;
  const user = await prisma.user.findUnique({
    where: { id: String(userId) },
    select: {
      image: true,
      deletedAt: true,
      deletionRequestedAt: true,
      accounts: { select: { id: true }, take: 1 },
      credentials: { select: { id: true }, take: 1 },
      sessions: { where: { expires: { gt: new Date() } }, select: { id: true }, take: 1 },
    },
  });
  if (!user || accountClosed(user)) return false;
  if (user.accounts.length || user.credentials.length || user.sessions.length) return false;
  const bound = boundDiscordId(user.image);
  if (requireBound) return Boolean(bound) && bound === String(providerAccountId ?? "");
  return !bound || bound === String(providerAccountId ?? "");
}

export async function discordLinkAllowed(account, profile) {
  if (account?.provider !== "discord" || !account.providerAccountId) return false;

  const linked = await prisma.account.findUnique({
    where: {
      provider_providerAccountId: { provider: "discord", providerAccountId: String(account.providerAccountId) },
    },
    select: { id: true, user: { select: { deletedAt: true, deletionRequestedAt: true } } },
  });
  if (linked) return !accountClosed(linked.user);
  if (profile?.verified !== true || !normaliseEmail(profile.email)) return false;

  const matches = await usersByEmail(profile.email);
  if (matches.length === 0) return true;
  if (matches.length > 1) return false;
  return pristineUser(matches[0].id, account.providerAccountId, { requireBound: true });
}

export function openAccountsOnly(adapter) {
  return {
    ...adapter,
    async getSessionAndUser(sessionToken) {
      const result = await adapter.getSessionAndUser(sessionToken);
      if (!result || accountClosed(result.user)) return null;
      return result;
    },
    async getUserByEmail(email) {
      const matches = await usersByEmail(email);
      if (matches.length !== 1) return null;
      return adapter.getUser(matches[0].id);
    },
    async linkAccount(account) {
      if (!(await pristineUser(account?.userId, account?.providerAccountId))) {
        throw new Error("This account cannot be linked to another sign-in.");
      }
      return adapter.linkAccount(account);
    },
  };
}

export const authOptions = {
  adapter: openAccountsOnly(PrismaAdapter(prisma)),
  secret: process.env.NEXTAUTH_SECRET,
  session: {
    strategy: "database",
    maxAge: 30 * 24 * 60 * 60,
  },
  providers: [
    DiscordProvider({
      clientId: process.env.DISCORD_CLIENT_ID,
      clientSecret: process.env.DISCORD_CLIENT_SECRET,
      issuer: "https://discord.com",
      allowDangerousEmailAccountLinking: true,
      profile: discordProfile,
      authorization: {
        params: { scope: "identify email", access_type: "offline" },
      },
    }),
  ],
  pages: {
    signIn: "/auth",
    signOut: "/",
  },
  events: {
    async signIn({ user, account, profile }) {
      if (account?.provider !== "discord" || !user?.id) return;

      // quickpay signs in through its own Discord application and shares this row. Its token also lists servers, which
      // quickshop never asks for, so a valid one stays: replacing it would empty the server list in quickpay. It answers
      // quickshop's only question (who is this) just as well.
      const stored = await prisma.account.findMany({ where: { userId: user.id, provider: "discord" }, select: { id: true, scope: true, expires_at: true } });
      const replaced = stored.filter((row) => !(String(row.scope ?? "").split(" ").includes("guilds") && Number(row.expires_at ?? 0) * 1000 > Date.now()));

      if (replaced.length) {
        await prisma.account.updateMany({
          where: { id: { in: replaced.map((row) => row.id) } },
          data: {
            access_token: account.access_token,
            refresh_token: account.refresh_token ?? undefined,
            expires_at: account.expires_at,
            scope: account.scope,
            token_type: account.token_type,
          },
        });
      }

      const image = discordAvatarUrl(profile);
      const name = profile?.name || profile?.global_name || profile?.username || user.name;
      // Shop invites can be limited to a Discord username, so the account keeps its current one. A username moves to
      // whoever holds it now on Discord; a legacy name#1234 account has none that is unique.
      const mapped = Boolean(profile) && "discordUsername" in profile;
      const discordUsername = mapped ? profile.discordUsername : uniqueDiscordUsername(profile);
      const legacyUsername = mapped ? !discordUsername : typeof profile?.username === "string" && !discordUsername;

      if (discordUsername) {
        await prisma.user
          .updateMany({
            where: { discordUsername, id: { not: user.id } },
            data: { discordUsername: null },
          })
          .catch((e) => console.error("clearing a stale Discord username failed:", e));
      }

      if (image || name || discordUsername || legacyUsername) {
        await prisma.user
          .update({
            where: { id: user.id },
            data: {
              image: image ?? undefined,
              name: name ?? undefined,
              discordUsername: discordUsername ?? (legacyUsername ? null : undefined),
            },
          })
          .catch((e) => console.error("profile refresh on sign-in failed:", e));
      }
    },

    async createUser({ user }) {
      if (!user?.email || !isMailConfigured()) return;
      try {
        await sendMail({
          to: user.email,
          subject: "Welcome to quickshop",
          html: renderWelcome({ name: user.name, link: `${getBaseUrl()}/app` }),
        });
      } catch (e) {
        console.error("welcome email failed:", e);
      }
    },
  },
  callbacks: {
    async signIn({ account, profile }) {
      if (!profile?.email) return false;
      if (await discordLinkAllowed(account, profile)) return true;
      return profile.verified === true ? "/auth?error=OAuthAccountNotLinked" : false;
    },
    async session({ session, user }) {
      if (session.user) {
        session.user.id = user.id;
        session.user.accountType = user.accountType;
        // The plan the seller has now, a granted plan included: what the dashboard locks and unlocks by.
        session.user.plan = effectivePlan(user);
        session.user.stripeAccountId = user.stripeAccountId ?? null;
      }
      return session;
    },
  },
};
