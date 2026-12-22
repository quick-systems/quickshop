import { fail, requireUser } from "@/lib/api";
import { csvDocument, downloadResponse, safeFilename } from "@/lib/csv";
import { featureCheck, planDenied } from "@/lib/entitlements";
import { msg } from "@/lib/msg";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { PRODUCT_EXPORT_HEADER, loadProductExport, productExportRows, reportAccess } from "@/lib/reports";
import { ROLE_DENIED } from "@/lib/shop-roles";

export const dynamic = "force-dynamic";

const UNKNOWN_SHOP = msg("Unknown shop");

// The catalogue as CSV (exports feature, "reports" role): prices, server modes, visibility and stock. Console
// commands are left out; the owner's store backup has them.
export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const access = await reportAccess(id, user.id);
  if (access.status === 404) return fail(UNKNOWN_SHOP, 404);
  if (access.status === 403) return fail(ROLE_DENIED, 403);

  const denial = featureCheck(access.owner, "exports");
  if (denial) return planDenied(denial);

  const limited = await rateLimit(`reports:export:${user.id}`, 10, 600);
  if (!limited.ok) return tooMany(limited.retryAfter);

  const { products, categories } = await loadProductExport(id);
  const rows = productExportRows(products, categories, access.shop.currency);
  return downloadResponse(csvDocument(PRODUCT_EXPORT_HEADER, rows), {
    filename: safeFilename(`${access.shop.name}-products`),
    headers: { "X-Export-Rows": String(rows.length) },
  });
}
