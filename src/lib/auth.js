import DiscordProvider from "next-auth/providers/discord";
import { PrismaAdapter } from "@next-auth/prisma-adapter";

import { prisma } from "@/lib/prisma";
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
      // Discord returns iss=https://discord.com on the callback (RFC 9207) and
      // openid-client rejects the response unless the provider declares the
      // same issuer. Without this every sign-in fails with error=OAuthCallback.
      issuer: "https://discord.com",
      // Legacy accounts predate Discord sign-in and have no row in `accounts`.
      // Link them by email; the signIn callback below only allows verified ones.
      allowDangerousEmailAccountLinking: true,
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
    async signIn({ profile }) {
      // Phone-only Discord accounts carry no email and quickshop needs one.
      if (!profile?.email) return false;
      // Email linking is only safe when Discord has verified the address.
      if (profile?.verified === false) return false;
      return true;
    },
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
