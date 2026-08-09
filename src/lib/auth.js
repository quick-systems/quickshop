import DiscordProvider from "next-auth/providers/discord";
import { PrismaAdapter } from "@next-auth/prisma-adapter";

import { prisma } from "@/lib/prisma";
import { sendMail, isMailConfigured } from "@/lib/mail";
import { renderWelcome } from "@/lib/email-templates";
import { getBaseUrl } from "@/lib/stripe";

/**
 * Builds the CDN url for a Discord profile. Animated avatars are prefixed with
 * "a_" and only served as .gif, so a .png url for one is a 404.
 */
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

/**
 * Sessions live in the shared database rather than in a JWT, so signing out or
 * deleting an account takes effect immediately. quickshop and quickpay share
 * the same user table, so one account works across both.
 */
export const authOptions = {
  adapter: PrismaAdapter(prisma),
  secret: process.env.NEXTAUTH_SECRET,
  session: {
    strategy: "database",
    maxAge: 30 * 24 * 60 * 60,
  },
  providers: [
    DiscordProvider({
      clientId: process.env.DISCORD_CLIENT_ID,
      clientSecret: process.env.DISCORD_CLIENT_SECRET,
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
    /**
     * The adapter only writes an Account row the first time a provider is
     * linked, so later sign-ins would keep stale tokens and a stale avatar.
     */
    async signIn({ user, account, profile }) {
      if (account?.provider !== "discord" || !user?.id) return;

      await prisma.account.updateMany({
        where: { userId: user.id, provider: "discord" },
        data: {
          access_token: account.access_token,
          refresh_token: account.refresh_token ?? undefined,
          expires_at: account.expires_at,
          scope: account.scope,
          token_type: account.token_type,
        },
      });

      const image = discordAvatarUrl(profile);
      const name = profile?.global_name || profile?.username || user.name;
      // The @username, which is what shop invites are addressed to. Kept
      // separate from `name`, which holds the display name and is not unique.
      const discordUsername =
        typeof profile?.username === "string" ? profile.username.toLowerCase() : null;

      if (image || name || discordUsername) {
        await prisma.user
          .update({
            where: { id: user.id },
            data: {
              image: image ?? undefined,
              name: name ?? undefined,
              discordUsername: discordUsername ?? undefined,
            },
          })
          // Refreshing a profile is not worth failing a sign-in over, and this
          // app can be live against a database whose migrations have not been
          // applied yet (they are owned by quickpay and run by hand).
          .catch((e) => console.error("profile refresh on sign-in failed:", e));
      }
    },

    /**
     * First sign-in. Best-effort: a welcome email that does not send must not
     * stop an account from being created.
     */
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
    async session({ session, user }) {
      if (session.user) {
        session.user.id = user.id;
        session.user.accountType = user.accountType;
        session.user.stripeAccountId = user.stripeAccountId ?? null;
      }
      return session;
    },
  },
};
