import { fail, requireUser } from "@/lib/api";
import { downloadResponse, safeFilename } from "@/lib/csv";
import { featureCheck, planDenied } from "@/lib/entitlements";
import { msg } from "@/lib/msg";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { loadStoreBackup, reportAccess } from "@/lib/reports";

export const dynamic = "force-dynamic";

const UNKNOWN_SHOP = msg("Unknown shop");
const OWNER_ONLY = msg("Only the shop owner can download the store backup");

// The store's configuration as JSON (exports feature, owner only): settings, look and widgets, server modes,
// products with commands and config, discount codes without usage. It holds the commands and server addresses,
// so no team role reaches it.
export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const access = await reportAccess(id, user.id);
  if (access.status === 404) return fail(UNKNOWN_SHOP, 404);
  if (!access.isOwner) return fail(OWNER_ONLY, 403);

  const denial = featureCheck(access.owner, "exports");
  if (denial) return planDenied(denial);

  const limited = await rateLimit(`reports:backup:${user.id}`, 5, 600);
  if (!limited.ok) return tooMany(limited.retryAfter);

  const backup = await loadStoreBackup(id);
  if (!backup) return fail(UNKNOWN_SHOP, 404);
  return downloadResponse(JSON.stringify(backup, null, 2), {
    filename: safeFilename(`${access.shop.name}-backup-${backup.exportedAt.slice(0, 10)}`, "json"),
    type: "application/json; charset=utf-8",
  });
}
