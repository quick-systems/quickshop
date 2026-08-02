import { prisma } from "@/lib/prisma";

/** Best-effort client IP from the usual proxy headers. */
export function getClientIp(request) {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "0.0.0.0";
}

/**
 * Fixed-window rate limit backed by Postgres, so it holds across serverless
 * instances (in-memory counters would reset on every cold start). One atomic
 * upsert increments the window's counter, or resets it once the window expires.
 *
 * Returns { ok, remaining, retryAfter }. Fails open - a limiter error must never
 * take an endpoint down.
 */
export async function rateLimit(key, limit, windowSec) {
  try {
    const window = `${windowSec} seconds`;
    const rows = await prisma.$queryRaw`
      INSERT INTO "quicksystems"."rate_limits" ("key", "count", "resetAt")
      VALUES (${key}, 1, now() + ${window}::interval)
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
    return { ok: true, remaining: limit, retryAfter: 0 };
  }
}

/** Standard JSON 429 with a Retry-After header. */
export function tooMany(retryAfter) {
  return Response.json(
    { error: true, message: "Too many requests - slow down and try again shortly." },
    { status: 429, headers: { "Retry-After": String(retryAfter || 60) } }
  );
}
