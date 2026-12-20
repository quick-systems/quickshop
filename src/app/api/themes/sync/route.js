import crypto from "crypto";
import { NextResponse } from "next/server";

import { forgetThemeList, forgetThemePages } from "@/lib/theme-cache";
import { syncThemes } from "@/lib/theme-sync";

let warnedAboutQueryKey = false;

function secretMatches(candidate, secret) {
  if (typeof candidate !== "string" || !candidate || typeof secret !== "string" || !secret) return false;
  const a = crypto.createHash("sha256").update(candidate).digest();
  const b = crypto.createHash("sha256").update(secret).digest();
  return crypto.timingSafeEqual(a, b);
}

function bearerToken(request, { strict }) {
  const header = (request.headers.get("authorization") || "").trim();
  if (header.startsWith("Bearer ")) return header.slice(7).trim();
  return strict ? "" : header;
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

export async function POST(request) {
  if (!secretMatches(bearerToken(request, { strict: true }), process.env.THEME_SYNC_SECRET)) return unauthorised();
  return runSync();
}

export async function GET(request) {
  const secret = process.env.THEME_SYNC_SECRET;
  const viaHeader = secretMatches(bearerToken(request, { strict: false }), secret);
  const viaQuery = !viaHeader && secretMatches(request.nextUrl.searchParams.get("key") ?? "", secret);
  if (!viaHeader && !viaQuery) return unauthorised();
  if (!warnedAboutQueryKey) {
    warnedAboutQueryKey = true;
    console.warn("GET /api/themes/sync is deprecated and will be removed; send POST with an Authorization: Bearer header instead");
  }
  return runSync();
}
