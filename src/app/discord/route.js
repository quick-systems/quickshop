import { redirect } from "next/navigation";

// The Discord invite lives in an env var so it can change without a deploy.
// Falls back to the support email until one is set.
export function GET() {
  const invite = process.env.NEXT_PUBLIC_DISCORD_INVITE;
  redirect(invite || "mailto:business@kotelek.dev");
}
