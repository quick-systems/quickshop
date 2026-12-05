import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { sameOrigin } from "@/lib/same-origin";
import { createGithub } from "@/lib/github";
import { connectionToken, markRevoked } from "@/lib/github-connection";
import { submissionsEnabled } from "@/lib/github-oauth";
import { themeAdminSource, writeAudit } from "@/lib/theme-admin";
import { checkPullFiles, githubReader } from "@/lib/theme-review";
import {
  SUBMISSION_SELECT,
  eventRow,
  failureMessage,
  publicSubmission,
  pullState,
  submissionsRepo,
  validSubmissionId,
} from "@/lib/theme-submissions";

export const dynamic = "force-dynamic";

const OPEN_STATUSES = ["submitted", "in_review", "merge_failed"];

const isPlain = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

export async function POST(request, { params }) {
  if (!sameOrigin(request)) return fail("Cross-site request blocked", 403);
  if (!submissionsEnabled()) return fail("Not found", 404);

  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const row = validSubmissionId(id) ? await prisma.themeSubmission.findUnique({ where: { id }, select: SUBMISSION_SELECT }) : null;
  const owner = row?.ownerId === user.id;
  const adminSource = row && !owner ? await themeAdminSource(user, { prisma }) : null;
  const admin = Boolean(adminSource);
  if (!row || (!owner && !admin)) return fail("Submission not found", 404);

  const limit = await rateLimit(`theme-refresh:${user.id}`, 30, 600);
  if (!limit.ok) return tooMany(limit.retryAfter);

  if (!row.prNumber) return fail("This submission has no pull request", 409);
  const upstream = submissionsRepo();
  if (!upstream) return fail("Theme submissions are not configured", 503);

  let token = String(process.env.GITHUB_TOKEN ?? "").trim() || null;
  let ownerToken = false;
  if (!token && owner) {
    const connection = await connectionToken(prisma, user.id);
    if (connection.token) {
      token = connection.token;
      ownerToken = true;
    }
  }

  let pull;
  try {
    pull = await createGithub({ token }).getPull(upstream, row.prNumber);
  } catch (err) {
    if (err?.code === "unauthorized" && ownerToken) await markRevoked(prisma, row.ownerId);
    const message = err?.code === "not_found" ? "The pull request was not found on GitHub" : failureMessage(err);
    await prisma.themeSubmission.update({ where: { id: row.id }, data: { lastError: message, lastSyncAt: new Date() } });
    if (err?.code === "rate_limited") {
      return Response.json({ error: true, message }, { status: 429, headers: { "Retry-After": String(err.retryAfter || 60) } });
    }
    return fail(message, 502);
  }

  const state = pullState(pull);
  const actorKind = owner ? "user" : "admin";
  const events = [];
  const data = { prState: state.prState, prMergedAt: state.prMergedAt, lastSyncAt: new Date(), lastError: null };
  if (state.headSha) data.headSha = state.headSha;

  const validation = isPlain(row.validation) ? { ...row.validation } : {};
  const files = await checkPullFiles({ reader: githubReader({ token }), repo: upstream, row });
  const outsideBefore = isPlain(validation.prFiles) && Array.isArray(validation.prFiles.outside) ? validation.prFiles.outside : [];
  validation.prFiles = files;
  data.validation = validation;
  if (files.outside.length && files.outside.join("\n") !== outsideBefore.join("\n")) {
    events.push(
      eventRow({ submissionId: row.id, draftId: row.draftId, actorId: user.id, actorKind, action: "pr_outside_files", detail: { files: files.outside } })
    );
  }
  const submittedSha = validation.submittedHeadSha ?? row.headSha;
  if (state.headSha && submittedSha && state.headSha !== submittedSha && validation.headChanged !== true) {
    validation.headChanged = true;
    events.push(
      eventRow({ submissionId: row.id, draftId: row.draftId, actorId: user.id, actorKind, action: "pr_head_changed", detail: { from: submittedSha, to: state.headSha } })
    );
  }
  if (state.prState !== row.prState) {
    events.push(
      eventRow({ submissionId: row.id, draftId: row.draftId, actorId: user.id, actorKind, action: `pr_${state.prState}`, detail: { from: row.prState, to: state.prState } })
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.themeSubmission.update({ where: { id: row.id }, data });
    if (state.prState === "closed" && OPEN_STATUSES.includes(row.status)) {
      const withdrawn = await tx.themeSubmission.updateMany({
        where: { id: row.id, status: { in: OPEN_STATUSES } },
        data: { status: "withdrawn" },
      });
      if (withdrawn.count) {
        events.push(
          eventRow({ submissionId: row.id, draftId: row.draftId, actorKind: "system", action: "withdrawn", detail: { reason: "pull request closed without merge" } })
        );
        if (row.draftId) {
          await tx.themeDraft.updateMany({ where: { id: row.draftId, status: "submitted" }, data: { status: "draft" } });
        }
      }
    }
    if (events.length) await tx.themeEvent.createMany({ data: events });
    if (!owner) {
      await writeAudit(tx, {
        actorId: user.id,
        app: "quickshop",
        action: "submission_refresh",
        targetType: "theme_submission",
        targetId: row.id,
        detail: { prState: state.prState, events: events.map((event) => event.action), adminSource },
      });
    }
  });

  const fresh = await prisma.themeSubmission.findUnique({ where: { id: row.id }, select: SUBMISSION_SELECT });
  return ok({ submission: publicSubmission(fresh) });
}
