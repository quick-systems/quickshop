import crypto from "crypto";
import { NextResponse } from "next/server";

import { forgetThemeList, forgetThemePages } from "@/lib/theme-cache";
import { syncThemes } from "@/lib/theme-sync";

function secretMatches(candidate, secret) {
  if (typeof candidate !== "string" || !candidate || typeof secret !== "string" || !secret) return false;
  const a = crypto.createHash("sha256").update(candidate).digest();
  const b = crypto.createHash("sha256").update(secret).digest();
  return crypto.timingSafeEqual(a, b);
}

function bearerToken(request) {
  const header = (request.headers.get("authorization") || "").trim();
  return header.startsWith("Bearer ") ? header.slice(7).trim() : "";
}

const unauthorised = () => NextResponse.json({ error: true, message: "Unauthorised" }, { status: 401 });

async function runSync() {
  try {
    const result = await syncThemes();
    // Only a sync that finished changes what the theme list shows; a failed one keeps the cache as it was.
    for (const slug of new Set([...(result?.synced ?? []), ...(result?.retired ?? [])])) forgetThemePages(slug);
    forgetThemeList();
    return NextResponse.json({ error: false, ...result });
  } catch (error) {
    console.error("theme sync failed:", error);
    return NextResponse.json({ error: true, message: "Sync failed" }, { status: 502 });
  }
}

// POST with a Bearer header only: the old GET with ?key= put the secret into access logs, so it is gone.
export async function POST(request) {
  if (!secretMatches(bearerToken(request), process.env.THEME_SYNC_SECRET)) return unauthorised();
  return runSync();
}
