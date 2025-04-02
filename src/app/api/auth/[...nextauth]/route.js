import NextAuth from "next-auth";
import DiscordProvider from "next-auth/providers/discord";

const authOptions = {
  providers: [
    DiscordProvider({
      clientId: process.env.DISCORD_CLIENT_ID,
      clientSecret: process.env.DISCORD_CLIENT_SECRET,
      scope: "identify guilds",
    }),
  ],
  pages: {
    signIn: "/auth",
    signOut: "/",
  },
  callbacks: {
    async signIn({ user }) {
      try {
        const response = await fetch(`https://quickpay.kotelek.dev/api/check_user.php?name=${user.name}`, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          }
        });

        const contentType = response.headers.get("content-type");
        if (!contentType || !contentType.includes("application/json")) {
          const text = await response.text();
          console.error("check_user response is not JSON:", text);
          return false;
        }

        const data = await response.json();

        if (!response.ok) {
          return false;
        }


        if (!data.user_exists) {
          const initResponse = await fetch(
            `https://quickpay.kotelek.dev/api/init_user.php?name=${encodeURIComponent(user.name)}&email=${encodeURIComponent(user.email)}&avatar=${encodeURIComponent(user.image)}`,
            {
              method: "GET",
            }
          );

          const initContentType = initResponse.headers.get("content-type");
          if (!initContentType || !initContentType.includes("application/json")) {
            const initText = await initResponse.text();
            console.error("init_user response is not JSON:", initText);
            return false;
          }
        }

        return true;
      } catch (error) {
        console.error("Błąd podczas logowania:", error);
        return false;
      }
    },
    async redirect({ url, baseUrl }) {
      if (url === "/api/auth/signout") return `${baseUrl}/`; 
      if (url === `${baseUrl}/app`) return `${baseUrl}/`;
      if (url.startsWith("/api/auth/error")) {
        const errorParam = new URL(url, baseUrl).searchParams.get("error") || "";
        return `${baseUrl}/auth?error=${encodeURIComponent(errorParam)}`;
      }
      return url.startsWith(baseUrl) ? url : `${baseUrl}/`;
    },
  }  
};

const nextAuthHandler = NextAuth(authOptions);

export { nextAuthHandler as POST, nextAuthHandler as GET };
