import { prisma } from "@/lib/prisma";
import { requireUser, requireShop, ok, fail } from "@/lib/api";
import { analyticsDaysFor } from "@/lib/config";
import { shopOwnerPlan } from "@/lib/shop-access";

export const dynamic = "force-dynamic";

/**
 * Daily sales totals for a shop over the last N days, gaps filled with zeros.
 *
 * How far back the caller may look depends on their plan. The cap is applied
 * here rather than in the UI, because the query string is the caller's to write
 * and `?days=90` would otherwise hand a Basic account the Pro feature.
 */
export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  if (!(await requireShop(id, user.id))) return fail("Unknown shop", 404);

  // The shop's own plan, which is its owner's - a member reads the history the
  // shop is entitled to, not the one their personal account would buy.
  const plan = await shopOwnerPlan(id);
  const maxDays = analyticsDaysFor(plan);
  const asked = Math.max(7, Number(request.nextUrl.searchParams.get("days")) || 30);
  // Clamped rather than rejected: a Basic account asking for 90 days gets the
  // 30 it is entitled to, plus the numbers below telling the UI why.
  const days = Math.min(maxDays, asked);

  const rows = await prisma.$queryRaw`
    SELECT to_char(date_trunc('day', "createdAt"), 'YYYY-MM-DD') AS day,
           SUM("price")::float8 AS total,
           COUNT(*)::int AS count
    FROM "quicksystems"."orders"
    WHERE "shopId" = ${id} AND "createdAt" >= now() - ${`${days} days`}::interval
    GROUP BY 1`;

  const byDay = new Map(rows.map((r) => [r.day, { total: Number(r.total), count: Number(r.count) }]));

  // Emit one bucket per day so the chart has a continuous axis.
  const series = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    const hit = byDay.get(key);
    series.push({ day: key, total: hit?.total ?? 0, count: hit?.count ?? 0 });
  }

  const totalRevenue = series.reduce((s, p) => s + p.total, 0);
  const totalOrders = series.reduce((s, p) => s + p.count, 0);

  return ok({
    days,
    series,
    totalRevenue,
    totalOrders,
    // So the UI can show which ranges are available without hardcoding the plan
    // rules a second time, and can say plainly when a request was trimmed.
    maxDays,
    plan,
    truncated: asked > maxDays,
  });
}
