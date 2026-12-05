import { adminFail, adminOk, readAdminBody, themeAdminRequest } from "@/lib/theme-admin-server";
import { writeAudit } from "@/lib/theme-admin";
import { appWriter } from "@/lib/theme-app-writer";
import { DISPATCH_EVENT, inspectAtMain, previewColumns } from "@/lib/theme-preview-pipeline";
import { githubReader, themesRepo, validThemeId } from "@/lib/theme-review";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request, { params }) {
  const guard = await themeAdminRequest(request, { mutation: true });
  if (guard.error) return guard.error;
  const { id } = await params;
  if (!validThemeId(id)) return adminFail("Theme not found", 404);
  const read = await readAdminBody(request);
  if (read.error) return read.error;
  const action = read.body?.action;
  const repo = themesRepo();
  const theme = await guard.prisma.theme.findUnique({ where: { id }, select: { id: true } });
  if (!theme) return adminFail("Theme not found", 404);

  if (action === "validate") {
    const reader = githubReader({ token: String(process.env.GITHUB_TOKEN ?? "").trim() || null });
    let inspected;
    try {
      inspected = await inspectAtMain({ reader, repo, slug: id });
    } catch (error) {
      return adminFail(`GitHub could not be read: ${String(error?.message ?? "error").slice(0, 120)}`, 502);
    }
    const columns = previewColumns(inspected);
    const data = inspected.ready ? { ...columns, image: inspected.cover } : columns;
    await guard.prisma.theme.update({ where: { id }, data });
    await guard.prisma.themeEvent.create({ data: { themeId: id, actorId: guard.admin.id, actorKind: "admin", action: "preview_validated", detail: { status: inspected.status, commit: inspected.commit, problems: inspected.problems.slice(0, 10).map((problem) => problem.message) } } });
    await writeAudit(guard.prisma, { actorId: guard.admin.id, app: guard.app, action: "theme_preview_validated", targetType: "theme", targetId: id, detail: { status: inspected.status, adminSource: guard.admin.source ?? null } });
    return adminOk({ preview: { status: inspected.status, problems: inspected.problems.slice(0, 20), commit: inspected.commit, generatedAt: inspected.generatedAt } });
  }

  if (action === "regenerate") {
    const writer = appWriter();
    if (!writer) return adminFail("The GitHub App is not configured", 503);
    try {
      await writer.dispatch(DISPATCH_EVENT, { slug: id, force: true });
    } catch (error) {
      return adminFail(`GitHub refused to start the preview workflow: ${String(error?.message ?? "error").slice(0, 160)}`, 502);
    }
    const run = await guard.prisma.themePreviewRun.create({ data: { slugs: [id], status: "requested", trigger: "admin" } });
    await guard.prisma.themeEvent.create({ data: { themeId: id, actorId: guard.admin.id, actorKind: "admin", action: "preview_regenerate_requested", detail: { runId: run.id } } });
    await writeAudit(guard.prisma, { actorId: guard.admin.id, app: guard.app, action: "theme_preview_regenerate", targetType: "theme", targetId: id, detail: { runId: run.id, adminSource: guard.admin.source ?? null } });
    return adminOk({ run: { id: run.id, status: run.status } }, 202);
  }

  return adminFail("Unknown action", 400);
}
