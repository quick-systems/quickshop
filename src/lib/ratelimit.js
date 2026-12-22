import { createHash } from "node:crypto";
import { isIP } from "node:net";

import { prisma } from "@/lib/prisma";
import { trustedClientIp } from "@/lib/custom-domain-server";

const MAX_KEY_LENGTH = 200;

function validIp(value) {
  const candidate = String(value ?? "").trim();
  return candidate && candidate.length <= 64 && !candidate.includes("%") && isIP(candidate) ? candidate : null;
}

function ipv6Groups(ip) {
  let value = ip.toLowerCase();
  const dotted = value.match(/(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (dotted) {
    const [a, b, c, d] = dotted.slice(1).map(Number);
    value = `${value.slice(0, -dotted[0].length)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const compressed = value.includes("::");
  const [head, tail] = compressed ? value.split("::") : [value, ""];
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const fill = compressed ? Array(8 - left.length - right.length).fill("0") : [];
  return [...left, ...fill, ...right].map((group) => group.padStart(4, "0"));
}

export function ipKey(ip) {
  if (isIP(ip) !== 6) return ip;
  const groups = ipv6Groups(ip);
  if (groups.slice(0, 5).every((group) => group === "0000") && groups[5] === "ffff") {
    const high = parseInt(groups[6], 16);
    const low = parseInt(groups[7], 16);
    return [high >> 8, high & 255, low >> 8, low & 255].join(".");
  }
  return `${groups.slice(0, 4).join(":")}::/64`;
}

// Vercel's edge sets x-vercel-forwarded-for and x-real-ip to the connecting address and drops the values a
// client sends (vercel.com/docs/headers/request-headers), so they identify the client only on Vercel. Anywhere
// else a client can send them, so they are ignored and only the hop the nearest proxy appended counts.
export function getClientIp(request, env = process.env) {
  const headers = request.headers;
  const proxied = trustedClientIp(headers, env);
  if (proxied) return proxied;
  if (env.VERCEL === "1") {
    const vercel = validIp(String(headers.get("x-vercel-forwarded-for") ?? "").split(",")[0]);
    if (vercel) return vercel;
    const real = validIp(headers.get("x-real-ip"));
    if (real) return real;
  }
  const hops = String(headers.get("x-forwarded-for") ?? "").split(",");
  return validIp(hops[hops.length - 1]) || "0.0.0.0";
}

export function getClientKey(request, env = process.env) {
  return ipKey(getClientIp(request, env));
}

export function rateLimitKey(key) {
  const value = String(key);
  if (value.length <= MAX_KEY_LENGTH) return value;
  const digest = createHash("sha256").update(value).digest("hex");
  return `${value.slice(0, 64)}#${digest}`;
}

// Rows outlive their window only briefly: quickpay shares this table and prunes it the same way, but
// traffic that only reaches quickshop must not grow it either.
export const PRUNE_CHANCE = 0.01;

export async function pruneRateLimits() {
  await prisma.$executeRaw`DELETE FROM "quicksystems"."rate_limits" WHERE "resetAt" < now() - interval '1 hour'`;
}

export async function rateLimit(key, limit, windowSec, { failClosed = false, random = Math.random } = {}) {
  if (random() < PRUNE_CHANCE) pruneRateLimits().catch(() => {});
  try {
    const window = `${windowSec} seconds`;
    const storedKey = rateLimitKey(key);
    const rows = await prisma.$queryRaw`
      INSERT INTO "quicksystems"."rate_limits" ("key", "count", "resetAt")
      VALUES (${storedKey}, 1, now() + ${window}::interval)
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "rate_limits"."resetAt" < now() THEN 1 ELSE "rate_limits"."count" + 1 END,
        "resetAt" = CASE WHEN "rate_limits"."resetAt" < now() THEN now() + ${window}::interval ELSE "rate_limits"."resetAt" END
      RETURNING "count", "resetAt"`;
    const row = rows?.[0];
    const count = Number(row?.count ?? 1);
    const resetAt = row?.resetAt ? new Date(row.resetAt) : new Date();
    if (count > limit) {
      const retryAfter = Math.max(1, Math.ceil((resetAt.getTime() - Date.now()) / 1000));
      return { ok: false, remaining: 0, retryAfter };
    }
    return { ok: true, remaining: Math.max(0, limit - count), retryAfter: 0 };
  } catch {
    if (failClosed) return { ok: false, remaining: 0, retryAfter: Math.max(1, Number(windowSec) || 60) };
    return { ok: true, remaining: limit, retryAfter: 0 };
  }
}

export function tooMany(retryAfter) {
  return Response.json(
    { error: true, message: "Too many requests - slow down and try again shortly." },
    { status: 429, headers: { "Retry-After": String(retryAfter || 60) } }
  );
}
