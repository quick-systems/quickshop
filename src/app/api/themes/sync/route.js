import { NextResponse } from "next/server";

import { syncThemes } from "@/lib/theme-sync";

/**
 * Pulls themes from GitHub into the database.
 *
 * Protected by a shared secret so only the sync job (or you) can trigger it,
 * not any visitor. The quickshop-themes GitHub Action calls this after a theme
 * merge, and our own server schedules the periodic sync; you can also call it
 * by hand.
 */
function authorised(request) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : header;
  const key = request.nextUrl.searchParams.get("key");

  // Accepted either as `Authorization: Bearer <secret>` or as ?key=<secret>,
  // because a plain scheduler is easier to point at a URL than at a header.
  const secret = process.env.THEME_SYNC_SECRET;
  if (!secret) return false;

  return token === secret || key === secret;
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
