import NextAuth from "next-auth";
import DiscordProvider from "next-auth/providers/discord";

// Define your NextAuth configuration
const authOptions = {
  providers: [
    DiscordProvider({
      clientId: process.env.DISCORD_CLIENT_ID,
      clientSecret: process.env.DISCORD_CLIENT_SECRET,
      scope: "identify guilds",
    }),
  ],
  // Add any other NextAuth options as needed
};

// Initialize NextAuth handler
const nextAuthHandler = NextAuth(authOptions);

export {nextAuthHandler as POST, nextAuthHandler as GET};