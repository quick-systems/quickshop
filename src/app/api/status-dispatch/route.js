import { createHash, timingSafeEqual } from "node:crypto";

export const dynamic = "force-dynamic";

// GitHub runs the status page's 5-minute uptime schedule only every few hours, so a Vercel
// schedule (vercel.json, every 15 minutes) asks it for a run. STATUS_DISPATCH_TOKEN is a
// fine-grained token with Actions: write on that one repository; without it, or without
// CRON_SECRET, this does nothing.
const WORKFLOW = "https://api.github.com/repos/xKotelek/status/actions/workflows/uptime.yml/dispatches";
const TIMEOUT_MS = 8000;

const digest = (value) => createHash("sha256").update(String(value)).digest();

function authorized(request, secret) {
  if (!secret) return false;
  const given = request.headers.get("authorization") ?? "";
  return timingSafeEqual(digest(given), digest(`Bearer ${secret}`));
}

export async function POST(request) {
  const env = process.env;
  if (!authorized(request, env.CRON_SECRET)) return new Response(null, { status: 401 });
  if (!env.STATUS_DISPATCH_TOKEN) return new Response(null, { status: 204 });

  try {
    const response = await fetch(WORKFLOW, {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${env.STATUS_DISPATCH_TOKEN}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "quickshop-status-dispatch",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ref: "master" }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.ok) return new Response(null, { status: 204 });
    console.warn(`status dispatch: GitHub answered ${response.status}`);
    return new Response(null, { status: 502 });
  } catch (error) {
    console.warn(`status dispatch failed: ${error?.name || "error"}`);
    return new Response(null, { status: 502 });
  }
}
