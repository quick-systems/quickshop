import { NextResponse } from "next/server";

import { syncThemes } from "@/lib/theme-sync";

function authorised(request) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : header;
  const key = request.nextUrl.searchParams.get("key");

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
