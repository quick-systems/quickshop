import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { sameOrigin } from "@/lib/same-origin";
import { createGithub } from "@/lib/github";
import { connectionToken, markRevoked } from "@/lib/github-connection";
import { hasScope, oauthConfig, submissionsEnabled } from "@/lib/github-oauth";
import { activeDeletion } from "@/lib/theme-deletion";
import { DRAFT_SELECT, checkSlug, isEditable, validDraftId } from "@/lib/theme-drafts";
import { validateTheme } from "@/lib/theme-schema";
import {
  LIVE_STATUSES,
  STALE_LOCK_MS,
  SUBMISSION_SELECT,
  commitMessage,
  eventRow,
  failureMessage,
  nearestPremium,
  newSubmissionId,
  openPullRequest,
  premiumCopyWarnings,
  publicSubmission,
  pullBody,
  pullTitle,
  reservedSlug,
  reviewForSubmission,
  submissionTheme,
  submissionsRepo,
  themeFiles,
  validationSummary,
} from "@/lib/theme-submissions";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const reconnect = (message) => Response.json({ error: true, code: "github_reconnect", message }, { status: 409 });

async function unlockableStatus(draft) {
  if (isEditable(draft)) return draft.status;
  if (draft.status !== "submitted") return null;
  if (Date.now() - new Date(draft.updatedAt).getTime() < STALE_LOCK_MS) return null;
  const live = await prisma.themeSubmission.findFirst({
    where: { draftId: draft.id, status: { in: LIVE_STATUSES } },
    select: { id: true },
  });
  return live ? null : "draft";
}

async function releaseUnusedSlug(slug, ownerId) {
  try {
    const used = await prisma.themeSubmission.findFirst({ where: { slug, ownerId, status: { not: "error" } }, select: { id: true } });
    if (!used) await prisma.themeSlug.deleteMany({ where: { slug, ownerId } });
  } catch {
    console.error(`Releasing the unused theme slug ${slug} failed`);
  }
}

export async function POST(request, { params }) {
  if (!sameOrigin(request)) return fail("Cross-site request blocked", 403);
  if (!submissionsEnabled()) return fail("Not found", 404);

  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const draft = validDraftId(id)
    ? await prisma.themeDraft.findFirst({ where: { id, ownerId: user.id }, select: DRAFT_SELECT })
    : null;
  if (!draft) return fail("Draft not found", 404);
  if (await activeDeletion(prisma, draft.slug)) return fail("Deletion was requested for this theme, so it cannot be submitted", 409);

  const limit = await rateLimit(`theme-submit:${user.id}`, 5, 3600);
  if (!limit.ok) return tooMany(limit.retryAfter);

  const upstream = submissionsRepo();
  if (!upstream || !oauthConfig()) return fail("Theme submissions are not configured", 503);

  const previousStatus = await unlockableStatus(draft);
  if (!previousStatus) return fail("This draft is already submitted or under review", 409);

  const review = reviewForSubmission(draft.data);
  if (!review.ok) {
    return Response.json(
      { error: true, message: "Fix the theme errors before submitting", errors: review.errors, cssErrors: review.cssErrors },
      { status: review.tooLarge ? 413 : 422 }
    );
  }

  const slug = draft.slug;
  if (checkSlug(slug).error) return fail("The draft slug is not valid. Change it before submitting.", 422);
  if (reservedSlug(slug)) return fail("This slug is reserved for a quickshop theme. Pick another slug.", 409);
  const claim = await prisma.themeSlug.findUnique({ where: { slug }, select: { ownerId: true } });
  if (claim && claim.ownerId !== user.id) return fail("This slug belongs to another theme author. Pick another slug.", 409);
  if (!claim) {
    const existing = await prisma.theme.findUnique({ where: { id: slug }, select: { id: true } });
    if (existing) return fail("This slug is already used by a published theme. Pick another slug.", 409);
  }

  const connection = await connectionToken(prisma, user.id);
  if (connection.error === "not_connected") {
    return Response.json({ error: true, code: "github_not_connected", message: "Connect GitHub to submit themes" }, { status: 409 });
  }
  if (connection.error) return reconnect("GitHub access has expired or was revoked. Connect GitHub again.");
  if (!hasScope(connection.row.scopes)) return reconnect("GitHub access is missing the public_repo permission. Connect GitHub again.");

  const login = connection.row.githubLogin;
  const submissionId = newSubmissionId();
  const snapshot = submissionTheme(review.theme, { login, submissionId });
  const recheck = validateTheme(snapshot);
  if (!recheck.ok) {
    return Response.json({ error: true, message: "Fix the theme errors before submitting", errors: recheck.errors, cssErrors: [] }, { status: 422 });
  }

  const proThemes = await prisma.theme.findMany({ where: { proOnly: true }, select: { id: true, name: true, data: true } });
  // Drafts started from a premium theme (before that was blocked) can't be published.
  if (draft.baseThemeId && proThemes.some((row) => row.id === draft.baseThemeId)) {
    return fail("This draft started from a premium theme, so it can't be submitted. Start a new draft from a free theme or a blank one.", 403);
  }
  const warnings = premiumCopyWarnings(snapshot, proThemes, { baseThemeId: draft.baseThemeId });
  const validation = validationSummary(snapshot, warnings, new Date(), nearestPremium(snapshot, proThemes, { baseThemeId: draft.baseThemeId }));

  const lock = await prisma.$transaction(async (tx) => {
    await tx.themeSlug.createMany({ data: [{ slug, ownerId: user.id }], skipDuplicates: true });
    const owner = await tx.themeSlug.findUnique({ where: { slug }, select: { ownerId: true } });
    if (owner?.ownerId !== user.id) return "slug";
    const moved = await tx.themeDraft.updateMany({
      where: { id: draft.id, ownerId: user.id, status: draft.status, updatedAt: draft.updatedAt },
      data: { status: "submitted" },
    });
    return moved.count ? "ok" : "busy";
  });
  if (lock === "slug") return fail("This slug belongs to another theme author. Pick another slug.", 409);
  if (lock === "busy") return fail("The draft changed while submitting. Try again.", 409);

  const base = {
    id: submissionId,
    draftId: draft.id,
    ownerId: user.id,
    slug,
    version: snapshot.meta.version ?? "1.0.0",
    snapshot,
  };

  let result;
  try {
    result = await openPullRequest({
      github: createGithub({ token: connection.token }),
      upstream,
      login,
      slug,
      submissionId,
      files: themeFiles(snapshot, slug),
      title: pullTitle(snapshot, slug),
      body: pullBody({ theme: snapshot, slug, submissionId, login, validation }),
      message: commitMessage(snapshot, slug, submissionId),
    });
  } catch (err) {
    if (err?.code === "unauthorized") await markRevoked(prisma, user.id);
    await prisma.themeDraft.updateMany({
      where: { id: draft.id, ownerId: user.id, status: "submitted" },
      data: { status: previousStatus },
    });
    if (!claim) await releaseUnusedSlug(slug, user.id);
    const message = failureMessage(err);
    const failed = await prisma.themeSubmission.create({
      data: { ...base, status: "error", validation, lastError: message },
      select: SUBMISSION_SELECT,
    });
    await prisma.themeEvent.create({
      data: eventRow({
        submissionId,
        draftId: draft.id,
        actorId: user.id,
        action: "submit_failed",
        detail: { code: String(err?.code ?? "error"), status: Number(err?.status ?? 0) },
      }),
    });
    console.error(`Theme submission ${submissionId} failed: ${err?.code ?? "error"} ${err?.status ?? ""}`.trim());
    if (err?.code === "unauthorized") return reconnect(message);
    if (err?.code === "rate_limited") {
      return Response.json(
        { error: true, message, submission: publicSubmission(failed) },
        { status: 429, headers: { "Retry-After": String(err.retryAfter || 60) } }
      );
    }
    return Response.json({ error: true, message, submission: publicSubmission(failed) }, { status: 502 });
  }

  const submission = await prisma.$transaction(async (tx) => {
    const row = await tx.themeSubmission.create({
      data: {
        ...base,
        status: "submitted",
        validation: { ...validation, submittedHeadSha: result.headSha, baseSha: result.baseSha, baseBranch: result.baseBranch },
        prNumber: result.prNumber,
        prUrl: result.prUrl,
        prState: "open",
        headSha: result.headSha,
        branch: result.branch,
        forkFullName: result.forkFullName,
        lastSyncAt: new Date(),
      },
      select: SUBMISSION_SELECT,
    });
    await tx.themeEvent.create({
      data: eventRow({
        submissionId,
        draftId: draft.id,
        actorId: user.id,
        action: "submitted",
        detail: { slug, version: base.version, prNumber: result.prNumber, warnings: warnings.length },
      }),
    });
    return row;
  });

  return ok({ submission: publicSubmission(submission) }, { status: 201 });
}
