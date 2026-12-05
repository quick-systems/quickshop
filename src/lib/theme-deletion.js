import { writeAudit } from "@/lib/theme-admin";
import { REQUIRED_CHECK } from "@/lib/theme-github-app";

export const DEFAULT_BRANCH = "main";
export const ACTIVE_DELETION = Object.freeze(["pending", "running", "failed"]);
export const DELETION_LOCK_MS = 120_000;
export const REASON_MAX = 500;

const SLUG = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const ID = /^[a-z0-9]{8,40}$/i;
const SHA = /^[0-9a-f]{40}$/;
const FINAL_SUBMISSION = ["rejected", "withdrawn", "error"];
const OPEN_PR_STATUSES = ["submitted", "in_review", "approved", "merge_failed"];
const BUSY_STATUSES = ["merging", "publishing"];
const MERGED_STATUSES = ["merged", "publish_failed", "published"];

export const DELETION_SELECT = {
  id: true,
  slug: true,
  themeId: true,
  kind: true,
  requesterId: true,
  draftId: true,
  submissionId: true,
  reason: true,
  status: true,
  stage: true,
  previousVisibility: true,
  branch: true,
  prNumber: true,
  prUrl: true,
  headSha: true,
  mergeCommitSha: true,
  shopsReset: true,
  error: true,
  attempts: true,
  lockedAt: true,
  decidedBy: true,
  decidedAt: true,
  decisionNote: true,
  completedAt: true,
  createdAt: true,
  updatedAt: true,
};

export class DeletionStop extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function failure(status, message, extra = {}) {
  return { ok: false, status, message, ...extra };
}

export function cleanReason(value) {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") return undefined;
  const text = value.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim();
  if (text.length > REASON_MAX) return undefined;
  return text || null;
}

export function deletionBranch(slug, id) {
  return `delete/${slug}-${String(id).slice(-8).toLowerCase()}`;
}

export function publicDeletion(row) {
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    kind: row.kind,
    status: row.status,
    stage: row.stage,
    reason: row.reason ?? null,
    prNumber: row.prNumber ?? null,
    prUrl: row.prUrl ?? null,
    mergeCommitSha: row.mergeCommitSha ?? null,
    error: row.error ?? null,
    decisionNote: row.decisionNote ?? null,
    createdAt: row.createdAt,
    decidedAt: row.decidedAt ?? null,
    completedAt: row.completedAt ?? null,
  };
}

export async function activeDeletion(prisma, slug) {
  if (!SLUG.test(String(slug))) return null;
  return prisma.themeDeletionRequest.findFirst({ where: { slug, status: { in: ACTIVE_DELETION } }, select: DELETION_SELECT });
}

function event(prisma, { slug, submissionId = null, draftId = null, actorId = null, actorKind, action, detail = {} }) {
  return prisma.themeEvent.create({ data: { submissionId, draftId, themeId: slug, actorId, actorKind, action, detail } });
}

export async function releaseSlugIfUnused(prisma, slug, ownerId) {
  if (!SLUG.test(String(slug)) || !ownerId) return false;
  const [draft, submission, theme, deletion] = await Promise.all([
    prisma.themeDraft.findFirst({ where: { slug, ownerId }, select: { id: true } }),
    prisma.themeSubmission.findFirst({ where: { slug, status: { notIn: FINAL_SUBMISSION } }, select: { id: true } }),
    prisma.theme.findUnique({ where: { id: slug }, select: { id: true } }),
    prisma.themeDeletionRequest.findFirst({ where: { slug, status: { in: ACTIVE_DELETION } }, select: { id: true } }),
  ]);
  if (draft || submission || theme || deletion) return false;
  const removed = await prisma.themeSlug.deleteMany({ where: { slug, ownerId } });
  return removed.count > 0;
}

async function submissionsFor(prisma, slug, ownerId) {
  return prisma.themeSubmission.findMany({
    where: { slug, ownerId },
    select: { id: true, draftId: true, status: true, prNumber: true, prState: true },
  });
}

export async function planUserDeletion(prisma, { ownerId, slug }) {
  const [subs, theme, active] = await Promise.all([
    submissionsFor(prisma, slug, ownerId),
    prisma.theme.findUnique({ where: { id: slug }, select: { id: true, source: true, submissionId: true, visibility: true } }),
    activeDeletion(prisma, slug),
  ]);
  const live = subs.filter((row) => !FINAL_SUBMISSION.includes(row.status));
  const ownTheme = theme && theme.source === "submission" && subs.some((row) => row.id === theme.submissionId) ? theme : null;
  if (theme && !ownTheme) return { kind: "foreign" };
  if (active) return { kind: "active", request: active };
  if (live.some((row) => BUSY_STATUSES.includes(row.status))) return { kind: "busy" };
  if (ownTheme || live.some((row) => row.prState === "merged" || MERGED_STATUSES.includes(row.status))) {
    return { kind: "request", theme: ownTheme, submission: ownTheme ? subs.find((row) => row.id === ownTheme.submissionId) : live.find((row) => row.prState === "merged") ?? live[0] };
  }
  const openPulls = live.filter((row) => row.prNumber && row.prState === "open" && OPEN_PR_STATUSES.includes(row.status));
  return { kind: openPulls.length ? "cancel" : "draft", openPulls, live };
}

export async function createDeletionRequest(prisma, args) {
  try {
    return await insertDeletionRequest(prisma, args);
  } catch (error) {
    if (error?.code !== "P2002") throw error;
    const existing = await activeDeletion(prisma, args.slug);
    if (!existing) throw error;
    return { request: existing, created: false };
  }
}

async function insertDeletionRequest(prisma, { slug, kind, requesterId = null, draftId = null, submissionId = null, theme = null, reason = null, status = "pending", now = new Date() }) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.themeDeletionRequest.findFirst({ where: { slug, status: { in: ACTIVE_DELETION } }, select: DELETION_SELECT });
    if (existing) return { request: existing, created: false };
    let previousVisibility = null;
    if (theme) {
      previousVisibility = theme.visibility ?? "public";
      await tx.theme.updateMany({ where: { id: slug }, data: { visibility: "hidden" } });
    }
    const request = await tx.themeDeletionRequest.create({
      data: { slug, kind, requesterId, draftId, submissionId, themeId: theme ? slug : null, reason, status, stage: "requested", previousVisibility, createdAt: now, updatedAt: now },
      select: DELETION_SELECT,
    });
    await event(tx, { slug, submissionId, draftId, actorId: requesterId, actorKind: requesterId ? "user" : "system", action: "deletion_requested", detail: { requestId: request.id, reason, status } });
    return { request, created: true };
  });
}

export async function deleteOwnTheme({ prisma, user, slug, draft = null, reason = null, writer = null, now = new Date() }) {
  if (!SLUG.test(String(slug))) return failure(404, "Theme not found");
  const plan = await planUserDeletion(prisma, { ownerId: user.id, slug });
  if (plan.kind === "foreign") return failure(404, "Theme not found");
  if (plan.kind === "active") return { ok: true, status: 200, outcome: "requested", request: publicDeletion(plan.request) };
  if (plan.kind === "busy") return failure(409, "A review step is running for this theme. Try again in a minute.", { code: "busy" });

  if (plan.kind === "request") {
    const { request } = await createDeletionRequest(prisma, {
      slug,
      kind: plan.theme ? "theme" : "submission",
      requesterId: user.id,
      draftId: draft?.id ?? null,
      submissionId: plan.submission?.id ?? null,
      theme: plan.theme,
      reason,
      now,
    });
    return { ok: true, status: 202, outcome: "requested", request: publicDeletion(request) };
  }

  if (plan.kind === "cancel") {
    if (!writer) {
      const { request } = await createDeletionRequest(prisma, { slug, kind: "submission", requesterId: user.id, draftId: draft?.id ?? null, submissionId: plan.openPulls[0].id, reason, now });
      return { ok: true, status: 202, outcome: "requested", request: publicDeletion(request) };
    }
    for (const row of plan.openPulls) {
      try {
        await writer.closePull(row.prNumber);
      } catch (error) {
        if (error?.code !== "not_found" && error?.code !== "unprocessable") {
          return failure(502, "GitHub did not close the pull request, so nothing was deleted. Try again in a moment.", { code: "github_error" });
        }
      }
    }
  }

  const ids = (plan.live ?? []).map((row) => row.id);
  const released = await prisma.$transaction(async (tx) => {
    if (ids.length) await tx.themeSubmission.updateMany({ where: { id: { in: ids }, status: { notIn: FINAL_SUBMISSION } }, data: { status: "withdrawn", prState: plan.kind === "cancel" ? "closed" : undefined } });
    for (const row of plan.openPulls ?? []) {
      await event(tx, { slug, submissionId: row.id, actorId: user.id, actorKind: "user", action: "withdrawn", detail: { reason: "author deleted the draft", prNumber: row.prNumber } });
    }
    await tx.themeDraft.deleteMany({ where: { slug, ownerId: user.id } });
    return releaseSlugIfUnused(tx, slug, user.id);
  });
  return { ok: true, status: 200, outcome: "deleted", closedPulls: (plan.openPulls ?? []).map((row) => row.prNumber), slugReleased: released };
}

async function claim(prisma, id, statuses, now) {
  const stale = new Date(now.getTime() - DELETION_LOCK_MS);
  for (const lock of [null, { lt: stale }]) {
    const moved = await prisma.themeDeletionRequest.updateMany({ where: { id, status: { in: statuses }, lockedAt: lock }, data: { status: "running", lockedAt: now, error: null, updatedAt: now } });
    if (moved.count) return true;
  }
  return false;
}

async function release(prisma, id, data, now) {
  await prisma.themeDeletionRequest.update({ where: { id }, data: { ...data, lockedAt: null, updatedAt: now } });
}

function checksState(runs) {
  const relevant = (Array.isArray(runs) ? runs : []).filter((run) => run?.name === REQUIRED_CHECK);
  if (!relevant.length) return "missing";
  if (relevant.some((run) => run.status !== "completed")) return "pending";
  return relevant.every((run) => run.conclusion === "success") ? "success" : "failure";
}

async function themeFiles(writer, slug) {
  const main = await writer.branchHead(DEFAULT_BRANCH);
  const listing = await writer.tree(main);
  if (listing.truncated) throw new DeletionStop(502, "tree_truncated", "The repository tree is too large to read in one request");
  const prefix = `themes/${slug}/`;
  return { main, root: listing.sha, files: listing.tree.filter((entry) => entry?.type === "blob" && typeof entry.path === "string" && entry.path.startsWith(prefix)) };
}

async function buildDeletionCommit(writer, slug, row) {
  const { main, root, files } = await themeFiles(writer, slug);
  if (!files.length) return { empty: true, main };
  const tree = await writer.createTree(root, files.map((file) => ({ path: file.path, mode: file.mode || "100644", type: "blob", sha: null })));
  const commit = await writer.createCommit(`Remove theme ${slug}\n\nDeletion request ${row.id} approved in Themes Admin.`, tree, [main]);
  return { empty: false, main, commit, count: files.length };
}

async function stageRequested(ctx) {
  const { prisma, row, writer, now } = ctx;
  const built = await buildDeletionCommit(writer, row.slug, row);
  if (built.empty) {
    await prisma.themeDeletionRequest.update({ where: { id: row.id }, data: { stage: "verified", updatedAt: now } });
    await event(prisma, { slug: row.slug, actorId: ctx.actor.id, actorKind: ctx.actor.kind, action: "deletion_no_files", detail: { requestId: row.id } });
    return "verified";
  }
  const branch = row.branch || deletionBranch(row.slug, row.id);
  if (await writer.branchSha(branch)) await writer.moveBranch(branch, built.commit);
  else await writer.createBranch(branch, built.commit);
  const open = await writer.openPulls(branch);
  const pull =
    open[0] ??
    (await writer.createPull({
      title: `Remove theme ${row.slug}`,
      head: branch,
      body: `Removes \`themes/${row.slug}/\` (${built.count} files) after deletion request ${row.id} was approved in quickshop Themes Admin.`,
    }));
  await prisma.themeDeletionRequest.update({
    where: { id: row.id },
    data: { stage: "pr_open", branch, prNumber: pull.number, prUrl: typeof pull.html_url === "string" ? pull.html_url : null, headSha: built.commit, updatedAt: now },
  });
  await event(prisma, { slug: row.slug, actorId: ctx.actor.id, actorKind: ctx.actor.kind, action: "deletion_pr_opened", detail: { requestId: row.id, prNumber: pull.number, files: built.count } });
  return "pr_open";
}

async function stagePrOpen(ctx) {
  const { prisma, row, writer, now } = ctx;
  const pull = await writer.getPull(row.prNumber);
  if (pull?.head?.ref !== row.branch) throw new DeletionStop(409, "pr_mismatch", "The pull request does not belong to this deletion");
  if (pull.merged === true || pull.merged_at) {
    const sha = SHA.test(String(pull.merge_commit_sha)) ? pull.merge_commit_sha : null;
    await prisma.themeDeletionRequest.update({ where: { id: row.id }, data: { stage: "merged", mergeCommitSha: sha, updatedAt: now } });
    return "merged";
  }
  if (pull.state !== "open") throw new DeletionStop(409, "pr_closed", "The deletion pull request was closed without merging. Retry to open a new one.");
  const head = pull.head?.sha;
  const main = await writer.branchHead(DEFAULT_BRANCH);
  const compared = await writer.compare(main, head);
  if (pull.mergeable === false || pull.mergeable_state === "dirty" || compared.behindBy > 0 || head !== row.headSha) {
    const built = await buildDeletionCommit(writer, row.slug, row);
    if (built.empty) {
      await writer.closePull(row.prNumber).catch(() => {});
      await prisma.themeDeletionRequest.update({ where: { id: row.id }, data: { stage: "verified", updatedAt: now } });
      return "verified";
    }
    await writer.moveBranch(row.branch, built.commit);
    await prisma.themeDeletionRequest.update({ where: { id: row.id }, data: { headSha: built.commit, updatedAt: now } });
    return "waiting";
  }
  const checks = checksState(await writer.checkRuns(head));
  if (checks === "failure") throw new DeletionStop(409, "checks_failed", "GitHub Actions validate failed on the deletion pull request");
  if (checks !== "success" || pull.mergeable === null || pull.mergeable === undefined) return "waiting";
  let merged = null;
  try {
    merged = await writer.merge(row.prNumber, { sha: head, title: `Remove theme ${row.slug} (#${row.prNumber})` });
  } catch (error) {
    const again = await writer.getPull(row.prNumber).catch(() => null);
    if (!(again && (again.merged === true || again.merged_at))) throw new DeletionStop(502, "merge_failed", String(error?.message ?? "GitHub refused the merge").slice(0, 300));
    merged = { sha: again.merge_commit_sha };
  }
  await prisma.themeDeletionRequest.update({ where: { id: row.id }, data: { stage: "merged", mergeCommitSha: SHA.test(String(merged?.sha)) ? merged.sha : null, updatedAt: now } });
  await event(prisma, { slug: row.slug, actorId: ctx.actor.id, actorKind: ctx.actor.kind, action: "deletion_pr_merged", detail: { requestId: row.id, prNumber: row.prNumber } });
  return "merged";
}

async function stageMerged(ctx) {
  const { prisma, row, writer, now } = ctx;
  const { files } = await themeFiles(writer, row.slug);
  if (files.length) throw new DeletionStop(409, "files_remain", `themes/${row.slug}/ is still in the repository after the merge`);
  await prisma.themeDeletionRequest.update({ where: { id: row.id }, data: { stage: "verified", updatedAt: now } });
  return "verified";
}

async function stageVerified(ctx) {
  const { prisma, row, now, app } = ctx;
  const result = await prisma.$transaction(async (tx) => {
    const shops = await tx.shop.updateMany({ where: { theme: row.slug }, data: { theme: null, themePalette: null } });
    const themes = await tx.theme.deleteMany({ where: { id: row.slug } });
    const submissions = await tx.themeSubmission.updateMany({ where: { slug: row.slug, status: { notIn: FINAL_SUBMISSION } }, data: { status: "withdrawn" } });
    const drafts = row.requesterId ? await tx.themeDraft.deleteMany({ where: { slug: row.slug, ownerId: row.requesterId } }) : { count: 0 };
    const slugs = await tx.themeSlug.deleteMany({ where: { slug: row.slug, ownerId: { not: null } } });
    await tx.themeDeletionRequest.update({
      where: { id: row.id },
      data: { status: "completed", stage: "done", shopsReset: shops.count, completedAt: now, lockedAt: null, error: null, updatedAt: now },
    });
    const detail = { requestId: row.id, prNumber: row.prNumber ?? null, mergeCommitSha: row.mergeCommitSha ?? null, shopsReset: shops.count, themeRows: themes.count, submissionsWithdrawn: submissions.count, draftsDeleted: drafts.count, slugReleased: slugs.count > 0 };
    await event(tx, { slug: row.slug, actorId: ctx.actor.id, actorKind: ctx.actor.kind, action: "theme_deleted", detail });
    await writeAudit(tx, { actorId: ctx.actor.kind === "admin" ? ctx.actor.id : null, app, action: "theme_deletion_completed", targetType: "theme", targetId: row.slug, detail: { ...detail, adminSource: ctx.actor.source ?? null } });
    return detail;
  });
  if (row.branch && ctx.writer) await ctx.writer.deleteBranch(row.branch).catch(() => {});
  return { stage: "done", result };
}

const STAGES = { requested: stageRequested, pr_open: stagePrOpen, merged: stageMerged };

export async function advanceDeletion({ prisma, id, writer, actor, app = "quickshop", now = new Date(), statuses = ["running", "failed"] }) {
  if (!ID.test(String(id))) return failure(404, "Deletion request not found");
  const current = await prisma.themeDeletionRequest.findUnique({ where: { id }, select: DELETION_SELECT });
  if (!current) return failure(404, "Deletion request not found");
  if (current.status === "completed") return { ok: true, status: 200, request: publicDeletion(current) };
  if (!["running", "failed", "pending"].includes(current.status)) return failure(409, `A ${current.status} request cannot continue`, { code: "status" });
  if (!(await claim(prisma, id, statuses, now))) {
    return failure(409, "This deletion is already being processed. It continues automatically.", { code: "in_progress" });
  }
  const ctx = { prisma, writer, actor, app, now, row: null };
  try {
    for (let step = 0; step < 6; step += 1) {
      ctx.row = await prisma.themeDeletionRequest.findUnique({ where: { id }, select: DELETION_SELECT });
      if (ctx.row.stage === "verified") {
        const done = await stageVerified(ctx);
        return { ok: true, status: 200, request: publicDeletion(await prisma.themeDeletionRequest.findUnique({ where: { id }, select: DELETION_SELECT })), result: done.result, completed: true };
      }
      const run = STAGES[ctx.row.stage];
      if (!run) break;
      if (!writer) throw new DeletionStop(503, "app_missing", "The GitHub App is not configured, so the theme cannot be removed from GitHub");
      const next = await run(ctx);
      if (next === "waiting" || next === "pr_open") break;
    }
    await release(prisma, id, { status: "running" }, now);
    return { ok: true, status: 202, request: publicDeletion(await prisma.themeDeletionRequest.findUnique({ where: { id }, select: DELETION_SELECT })) };
  } catch (error) {
    const stop = error instanceof DeletionStop ? error : new DeletionStop(502, String(error?.code ?? "github_error").slice(0, 40), String(error?.message ?? "GitHub could not be reached").slice(0, 300));
    const row = ctx.row ?? current;
    await release(prisma, id, { status: "failed", error: stop.message, attempts: (row.attempts ?? 0) + 1 }, now);
    await event(prisma, { slug: row.slug, actorId: actor.id, actorKind: actor.kind, action: "deletion_failed", detail: { requestId: id, stage: row.stage, code: stop.code } });
    return failure(stop.status, stop.message, { code: stop.code, request: publicDeletion(await prisma.themeDeletionRequest.findUnique({ where: { id }, select: DELETION_SELECT })) });
  }
}

export async function decideDeletion({ prisma, admin, app, id, decision, note = null, writer, now = new Date() }) {
  if (!ID.test(String(id))) return failure(404, "Deletion request not found");
  const row = await prisma.themeDeletionRequest.findUnique({ where: { id }, select: DELETION_SELECT });
  if (!row) return failure(404, "Deletion request not found");
  const actor = { id: admin.id, kind: "admin", source: admin.source ?? null };

  if (decision === "reject") {
    if (row.status !== "pending" && !(row.status === "failed" && row.stage === "requested")) {
      return failure(409, "Only a request that has not touched GitHub yet can be rejected", { code: "status" });
    }
    const done = await prisma.$transaction(async (tx) => {
      const moved = await tx.themeDeletionRequest.updateMany({ where: { id, status: row.status, stage: "requested" }, data: { status: "rejected", decidedBy: admin.id, decidedAt: now, decisionNote: note, lockedAt: null, updatedAt: now } });
      if (!moved.count) return false;
      if (row.previousVisibility) await tx.theme.updateMany({ where: { id: row.slug }, data: { visibility: row.previousVisibility } });
      await event(tx, { slug: row.slug, submissionId: row.submissionId, actorId: admin.id, actorKind: "admin", action: "deletion_rejected", detail: { requestId: id, note } });
      await writeAudit(tx, { actorId: admin.id, app, action: "theme_deletion_rejected", targetType: "theme", targetId: row.slug, detail: { requestId: id, note, adminSource: admin.source ?? null } });
      return true;
    });
    if (!done) return failure(409, "The request changed in the meantime. Reload and try again.", { code: "conflict" });
    return { ok: true, status: 200, request: publicDeletion(await prisma.themeDeletionRequest.findUnique({ where: { id }, select: DELETION_SELECT })) };
  }

  if (decision === "approve") {
    if (row.status !== "pending") return failure(409, row.status === "failed" ? "Use Retry for a failed deletion" : `A ${row.status} request cannot be approved`, { code: "status" });
    if (!writer) return failure(503, "The GitHub App is not configured, so the theme cannot be removed from GitHub", { code: "app_missing" });
    const moved = await prisma.themeDeletionRequest.updateMany({ where: { id, status: "pending" }, data: { decidedBy: admin.id, decidedAt: now, decisionNote: note, updatedAt: now } });
    if (!moved.count) return failure(409, "The request changed in the meantime. Reload and try again.", { code: "conflict" });
    await writeAudit(prisma, { actorId: admin.id, app, action: "theme_deletion_approved", targetType: "theme", targetId: row.slug, detail: { requestId: id, note, adminSource: admin.source ?? null } });
    await event(prisma, { slug: row.slug, submissionId: row.submissionId, actorId: admin.id, actorKind: "admin", action: "deletion_approved", detail: { requestId: id } });
    return advanceDeletion({ prisma, id, writer, actor, app, now, statuses: ["pending"] });
  }

  if (decision === "retry") {
    if (row.status !== "failed" && row.status !== "running") return failure(409, `A ${row.status} request cannot be retried`, { code: "status" });
    if (!writer) return failure(503, "The GitHub App is not configured, so the theme cannot be removed from GitHub", { code: "app_missing" });
    if (row.stage === "pr_open" && row.prNumber) {
      const pull = await writer.getPull(row.prNumber).catch(() => null);
      if (pull && pull.state === "closed" && !(pull.merged === true || pull.merged_at)) {
        await prisma.themeDeletionRequest.update({ where: { id }, data: { stage: "requested", prNumber: null, prUrl: null, headSha: null, updatedAt: now } });
      }
    }
    await writeAudit(prisma, { actorId: admin.id, app, action: "theme_deletion_retried", targetType: "theme", targetId: row.slug, detail: { requestId: id, stage: row.stage, adminSource: admin.source ?? null } });
    return advanceDeletion({ prisma, id, writer, actor, app, now });
  }

  return failure(400, "Unknown decision");
}

export async function adminDeleteTheme({ prisma, admin, app, slug, reason = null, writer, now = new Date() }) {
  if (!SLUG.test(String(slug))) return failure(404, "Theme not found");
  const theme = await prisma.theme.findUnique({ where: { id: slug }, select: { id: true, visibility: true, source: true, submissionId: true } });
  if (!theme) return failure(404, "Theme not found");
  if (!writer) return failure(503, "The GitHub App is not configured, so the theme cannot be removed from GitHub", { code: "app_missing" });
  const { request, created } = await createDeletionRequest(prisma, { slug, kind: "theme", requesterId: null, submissionId: theme.submissionId ?? null, theme, reason, now });
  if (!created) return failure(409, "A deletion is already open for this theme", { code: "active", request: publicDeletion(request) });
  return decideDeletion({ prisma, admin, app, id: request.id, decision: "approve", note: reason, writer, now });
}

export async function deletionOverview(prisma, { take = 100 } = {}) {
  const rows = await prisma.themeDeletionRequest.findMany({ orderBy: { createdAt: "desc" }, take, select: { ...DELETION_SELECT, requester: { select: { id: true, name: true, discordUsername: true } } } });
  const slugs = [...new Set(rows.map((row) => row.slug))];
  const [themes, events, shops] = await Promise.all([
    slugs.length ? prisma.theme.findMany({ where: { id: { in: slugs } }, select: { id: true, name: true, status: true, visibility: true, publishedAt: true } }) : [],
    slugs.length ? prisma.themeEvent.findMany({ where: { themeId: { in: slugs }, action: { startsWith: "deletion_" } }, orderBy: { createdAt: "desc" }, take: 300, select: { themeId: true, action: true, actorKind: true, detail: true, createdAt: true } }) : [],
    slugs.length ? prisma.shop.groupBy({ by: ["theme"], where: { theme: { in: slugs } }, _count: { _all: true } }) : [],
  ]);
  const themeOf = new Map(themes.map((row) => [row.id, row]));
  const shopsOf = new Map(shops.map((row) => [row.theme, Number(row._count?._all ?? 0)]));
  return rows.map((row) => ({
    ...publicDeletion(row),
    author: row.requester ? { id: row.requester.id, name: row.requester.name ?? null, discordUsername: row.requester.discordUsername ?? null } : null,
    theme: themeOf.get(row.slug) ? { name: themeOf.get(row.slug).name, status: themeOf.get(row.slug).status, visibility: themeOf.get(row.slug).visibility, publishedAt: themeOf.get(row.slug).publishedAt ?? null } : null,
    shops: shopsOf.get(row.slug) ?? 0,
    attempts: row.attempts ?? 0,
    history: events.filter((item) => item.themeId === row.slug && (item.detail?.requestId === row.id || !item.detail?.requestId)).slice(0, 20).map((item) => ({ action: item.action, actorKind: item.actorKind, at: item.createdAt, code: item.detail?.code ?? null })),
  }));
}
