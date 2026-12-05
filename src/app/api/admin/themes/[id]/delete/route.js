import { adminFail, adminOk, readAdminBody, themeAdminRequest } from "@/lib/theme-admin-server";
import { appWriter } from "@/lib/theme-app-writer";
import { forgetThemePages } from "@/lib/theme-cache";
import { adminDeleteTheme, cleanReason } from "@/lib/theme-deletion";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request, { params }) {
  const guard = await themeAdminRequest(request, { mutation: true });
  if (guard.error) return guard.error;
  const { id } = await params;
  const read = await readAdminBody(request);
  if (read.error) return read.error;
  const reason = cleanReason(read.body?.reason);
  if (reason === undefined || !reason) return adminFail("Give a reason of up to 500 characters", 400);
  if (read.body?.confirm !== id) return adminFail("Type the theme slug to confirm the deletion", 400);
  const result = await adminDeleteTheme({ prisma: guard.prisma, admin: guard.admin, app: guard.app, slug: id, reason, writer: appWriter() });
  if (result.completed) forgetThemePages(id);
  if (!result.ok) return adminFail(result.message, result.status, { code: result.code ?? null, request: result.request ?? null });
  return adminOk({ request: result.request }, result.status);
}
