import { createHash, timingSafeEqual } from "node:crypto";

import { prisma } from "@/lib/prisma";
import { appWriter } from "@/lib/theme-app-writer";
import { forgetThemePages } from "@/lib/theme-cache";
import { advanceDeletion } from "@/lib/theme-deletion";
import { acceptReport, advancePreviewRun, parseReport } from "@/lib/theme-preview-pipeline";
import { githubReader, runSubmissionAction, themesRepo } from "@/lib/theme-review";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_BODY = 256 * 1024;
const SYSTEM = { id: null, kind: "system", source: "pipeline" };

function authorised(request) {
  const header = (request.headers.get("authorization") || "").trim();
  const candidate = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const secret = process.env.THEME_SYNC_SECRET;
  if (!candidate || typeof secret !== "string" || !secret) return false;
  return timingSafeEqual(createHash("sha256").update(candidate).digest(), createHash("sha256").update(secret).digest());
}

const reply = (status, data) => Response.json({ error: status >= 400, ...data }, { status });

async function publishPending(slugs) {
  if (!slugs.length) return [];
  const rows = await prisma.themeSubmission.findMany({ where: { slug: { in: slugs }, status: { in: ["merged", "publish_failed"] } }, select: { id: true, slug: true, validation: true } });
  const out = [];
  const reader = githubReader({ token: String(process.env.GITHUB_TOKEN ?? "").trim() || null });
  for (const row of rows) {
    const operation = row.validation?.operation;
    if (operation?.code !== "previews_pending" || typeof operation.by !== "string") continue;
    const result = await runSubmissionAction({ prisma, admin: { id: operation.by, source: "pipeline" }, app: "quickshop", id: row.id, input: { action: "publish" }, reader, repo: themesRepo() });
    out.push({ submission: row.id, slug: row.slug, status: result.ok ? "published" : result.code ?? "failed" });
    if (result.ok) forgetThemePages(row.slug);
  }
  return out;
}

export async function POST(request) {
  if (!authorised(request)) return reply(401, { message: "Unauthorised" });
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_BODY) return reply(413, { message: "Request body is too large" });
  let body;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY) return reply(413, { message: "Request body is too large" });
    body = JSON.parse(text);
  } catch {
    return reply(400, { message: "Body must be JSON" });
  }
  const repo = themesRepo();
  const writer = appWriter();
  const reader = githubReader({ token: String(process.env.GITHUB_TOKEN ?? "").trim() || null });

  try {
    if (body?.action === "previews_report") {
      const parsed = parseReport(body);
      if (parsed.error) return reply(400, { message: parsed.error });
      const result = await acceptReport({ prisma, report: parsed.report, writer, reader, repo });
      return reply(result.status, { message: result.message ?? null, run: result.run ? { id: result.run.id, status: result.run.status, prNumber: result.run.prNumber ?? null } : null });
    }

    if (body?.action === "advance") {
      const pr = Number(body.pr);
      if (!Number.isInteger(pr) || pr < 1) return reply(400, { message: "Invalid pull request number" });
      if (!writer) return reply(503, { message: "The GitHub App is not configured" });
      const deletion = await prisma.themeDeletionRequest.findFirst({ where: { prNumber: pr, status: { in: ["running", "failed"] } }, select: { id: true, slug: true } });
      if (deletion) {
        const result = await advanceDeletion({ prisma, id: deletion.id, writer, actor: SYSTEM });
        if (result.completed) forgetThemePages(deletion.slug);
        return reply(result.ok ? 200 : result.status, { kind: "deletion", stage: result.request?.stage ?? null, status: result.request?.status ?? null, message: result.message ?? null });
      }
      const run = await prisma.themePreviewRun.findFirst({ where: { prNumber: pr, status: "pr_open" }, orderBy: { createdAt: "desc" } });
      if (run) {
        const result = await advancePreviewRun({ prisma, run, writer, publishPending });
        return reply(result.ok ? 200 : result.status, { kind: "previews", merged: result.merged === true, waiting: result.waiting ?? null, published: result.published ?? [], message: result.message ?? null });
      }
      return reply(404, { message: "No pipeline operation is waiting for this pull request" });
    }
  } catch (error) {
    console.error("theme pipeline failed:", error?.code ?? null, String(error?.message ?? "").slice(0, 200));
    return reply(502, { message: "The pipeline step failed. It can be retried." });
  }
  return reply(400, { message: "Unknown action" });
}
