import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { ROLE_DENIED, shopForCapability } from "@/lib/shop-roles";
import { analyticsDaysFor } from "@/lib/config";
import { shopOwnerPlan } from "@/lib/shop-access";

export const dynamic = "force-dynamic";

export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const access = await shopForCapability(id, user.id, "reports", { id: true });
  if (!access.shop) return fail("Unknown shop", 404);
  if (access.denied) return fail(ROLE_DENIED, 403);

  const plan = await shopOwnerPlan(id);
  const maxDays = analyticsDaysFor(plan);
  const asked = Math.max(7, Number(request.nextUrl.searchParams.get("days")) || 30);
  const days = Math.min(maxDays, asked);
  const comparable = days * 2 <= maxDays;
  const span = comparable ? days * 2 : days;

  const rows = await prisma.$queryRaw`
    SELECT to_char(date_trunc('day', "createdAt"), 'YYYY-MM-DD') AS day,
           SUM("price")::float8 AS total,
           COUNT(*)::int AS count
    FROM "quicksystems"."orders"
    WHERE "shopId" = ${id} AND "refundedAt" IS NULL AND "createdAt" >= now() - ${`${span} days`}::interval
    GROUP BY 1`;

  const byDay = new Map(rows.map((r) => [r.day, { total: Number(r.total), count: Number(r.count) }]));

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

  let previousRevenue = null;
  let previousOrders = null;
  if (comparable) {
    previousRevenue = 0;
    previousOrders = 0;
    for (let i = days * 2 - 1; i >= days; i--) {
      const d = new Date(today);
      d.setUTCDate(d.getUTCDate() - i);
      const hit = byDay.get(d.toISOString().slice(0, 10));
      if (!hit) continue;
      previousRevenue += hit.total;
      previousOrders += hit.count;
    }
  }

  return ok({
    days,
    series,
    totalRevenue,
    totalOrders,
    previousRevenue,
    previousOrders,
    maxDays,
    plan,
    truncated: asked > maxDays,
  });
}
