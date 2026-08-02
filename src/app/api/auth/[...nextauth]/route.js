import NextAuth from "next-auth";
import { authOptions } from "@/lib/auth";

const nextAuthHandler = NextAuth(authOptions);

export { nextAuthHandler as POST, nextAuthHandler as GET };
