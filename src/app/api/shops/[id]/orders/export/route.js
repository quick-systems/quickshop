import { fail, requireUser } from "@/lib/api";
import { csvDocument, downloadResponse, safeFilename } from "@/lib/csv";
import { featureCheck, planDenied } from "@/lib/entitlements";
import { msg } from "@/lib/msg";
import { prisma } from "@/lib/prisma";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { EXPORT_MESSAGES, EXPORT_STATUSES, loadOrderExport, orderExportHeader, orderExportRow, reportAccess, reportWindow } from "@/lib/reports";
import { ROLE_DENIED } from "@/lib/shop-roles";

export const dynamic = "force-dynamic";

const UNKNOWN_SHOP = msg("Unknown shop");

// Orders as CSV (exports feature, "reports" role), filtered by dates inside the plan's window, status, product and
// server mode. The buyer's email is personal data: only the owner's file has it, members get the nickname alone.
// At most REPORT_ORDER_CAP orders, newest first; X-Export-Truncated says older ones were left out.
export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const access = await reportAccess(id, user.id);
  if (access.status === 404) return fail(UNKNOWN_SHOP, 404);
  if (access.status === 403) return fail(ROLE_DENIED, 403);

  const denial = featureCheck(access.owner, "exports");
  if (denial) return planDenied(denial);

  const search = request.nextUrl.searchParams;
  const status = search.get("status") || "all";
  if (!EXPORT_STATUSES.includes(status)) return fail(EXPORT_MESSAGES.badStatus);

  const productId = search.get("product") || null;
  const modeId = search.get("mode") || null;
  const [categories, codes] = await Promise.all([
    prisma.category.findMany({ where: { shopId: id }, select: { id: true, name: true, internalIp: true }, take: 1000 }),
    prisma.promoCode.findMany({ where: { shopId: id }, select: { id: true, code: true }, take: 10000 }),
  ]);
  let serverIp = null;
  if (modeId) {
    const mode = categories.find((category) => category.id === modeId);
    if (!mode || !mode.internalIp?.trim()) return fail(EXPORT_MESSAGES.badMode);
    serverIp = mode.internalIp.trim();
  }

  const limited = await rateLimit(`reports:export:${user.id}`, 10, 600);
  if (!limited.ok) return tooMany(limited.retryAfter);

  const window = reportWindow(access.plan, { from: search.get("from"), to: search.get("to"), days: search.get("days") });
  const includeEmail = access.isOwner;
  const { orders, truncated } = await loadOrderExport(id, { window, status, productId, serverIp, includeEmail });

  const modes = new Map();
  for (const category of categories) {
    const ip = String(category.internalIp ?? "").trim().toLowerCase();
    if (ip) modes.set(ip, modes.has(ip) ? `${modes.get(ip)} / ${category.name}` : category.name);
  }
  const codeNames = new Map(codes.map((code) => [code.id, code.code]));
  const rows = orders.map((order) => orderExportRow(order, { includeEmail, codes: codeNames, modes }));

  return downloadResponse(csvDocument(orderExportHeader(includeEmail), rows), {
    filename: safeFilename(`${access.shop.name}-orders-${window.from}-${window.to}`),
    headers: {
      "X-Export-Rows": String(rows.length),
      "X-Export-Truncated": truncated ? "1" : "0",
      "X-Export-From": window.from,
      "X-Export-To": window.to,
    },
  });
}
