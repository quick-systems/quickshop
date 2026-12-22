import { fail, ok, requireUser } from "@/lib/api";
import { featureCheck, planMessage } from "@/lib/entitlements";
import { msg } from "@/lib/msg";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { exportFilters, loadReport, reportAccess, reportWindow } from "@/lib/reports";
import { ROLE_DENIED } from "@/lib/shop-roles";

export const dynamic = "force-dynamic";

const UNKNOWN_SHOP = msg("Unknown shop");

// The store report for the dates asked (from and to as YYYY-MM-DD, or days), never further back than the owner's
// plan keeps. Every plan gets revenue, orders and average order value; the breakdowns need advancedAnalytics,
// and without it the answer says so in advancedLocked instead of failing, so the page can still show the summary.
export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const access = await reportAccess(id, user.id);
  if (access.status === 404) return fail(UNKNOWN_SHOP, 404);
  if (access.status === 403) return fail(ROLE_DENIED, 403);

  const limited = await rateLimit(`reports:view:${user.id}`, 60, 60);
  if (!limited.ok) return tooMany(limited.retryAfter);

  const search = request.nextUrl.searchParams;
  const window = reportWindow(access.plan, { from: search.get("from"), to: search.get("to"), days: search.get("days") });
  const advancedDenial = featureCheck(access.owner, "advancedAnalytics");
  const exportsDenial = featureCheck(access.owner, "exports");
  const [report, filters] = await Promise.all([
    loadReport(id, { window, advanced: !advancedDenial, currency: access.shop.currency }),
    exportsDenial ? null : exportFilters(id),
  ]);

  return ok({
    plan: access.plan,
    role: access.role,
    owner: access.isOwner,
    name: access.shop.name,
    currency: access.shop.currency,
    window: { from: window.from, to: window.to, days: window.days, maxDays: window.maxDays, earliest: window.earliest, clamped: window.clamped },
    ...report,
    filters,
    advancedLocked: advancedDenial ? { message: planMessage(advancedDenial), ...advancedDenial } : null,
    exportsLocked: exportsDenial ? { message: planMessage(exportsDenial), ...exportsDenial } : null,
  });
}
