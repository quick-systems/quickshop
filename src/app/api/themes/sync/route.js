import { NextResponse } from "next/server";

import { syncThemes } from "@/lib/theme-sync";

/**
 * Pulls themes from GitHub into the database.
 *
 * Protected by a shared secret so only a cron job (or you) can trigger it, not
 * any visitor. Point a Vercel Cron at this path with the header set, or call it
 * manually after merging a theme PR.
 */
function authorised(request) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : header;
  const key = request.nextUrl.searchParams.get("key");

  // THEME_SYNC_SECRET is what the quickshop-themes GitHub Action sends after a
  // theme merge. Vercel Cron ignores it and sends `Bearer $CRON_SECRET`
  // instead, and only when CRON_SECRET is set at all - so accept both, or the
  // nightly sync in vercel.json silently 401s forever.
  const secrets = [process.env.THEME_SYNC_SECRET, process.env.CRON_SECRET].filter(Boolean);
  if (!secrets.length) return false;

  return secrets.some((secret) => token === secret || key === secret);
}

export async function GET(request) {
  if (!authorised(request)) {
    return NextResponse.json({ error: true, message: "Unauthorised" }, { status: 401 });
  }

  try {
    const result = await syncThemes();
    return NextResponse.json({ error: false, ...result });
  } catch (error) {
    console.error("theme sync failed:", error);
    return NextResponse.json({ error: true, message: "Sync failed" }, { status: 502 });
  }
}
