import { redirect } from "next/navigation";

export function GET() {
  const invite = process.env.NEXT_PUBLIC_DISCORD_INVITE;
  redirect(invite || "mailto:business@kotelek.dev");
}
