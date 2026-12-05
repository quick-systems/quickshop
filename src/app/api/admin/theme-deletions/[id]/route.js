import { adminFail, adminOk, readAdminBody, themeAdminRequest } from "@/lib/theme-admin-server";
import { appWriter } from "@/lib/theme-app-writer";
import { forgetThemePages } from "@/lib/theme-cache";
import { cleanReason, decideDeletion } from "@/lib/theme-deletion";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const DECISIONS = ["approve", "reject", "retry"];

export async function POST(request, { params }) {
  const guard = await themeAdminRequest(request, { mutation: true });
  if (guard.error) return guard.error;
  const { id } = await params;
  const read = await readAdminBody(request);
  if (read.error) return read.error;
  const decision = read.body?.action;
  if (!DECISIONS.includes(decision)) return adminFail("Unknown action", 400);
  const note = cleanReason(read.body?.note);
  if (note === undefined) return adminFail("The note can be at most 500 characters", 400);
  if (decision === "reject" && !note) return adminFail("Give a reason for rejecting the deletion", 400);
  const result = await decideDeletion({ prisma: guard.prisma, admin: guard.admin, app: guard.app, id, decision, note, writer: appWriter() });
  if (result.completed) forgetThemePages(result.request?.slug);
  if (!result.ok) return adminFail(result.message, result.status, { code: result.code ?? null, request: result.request ?? null });
  return adminOk({ request: result.request, result: result.result ?? null }, result.status);
}
