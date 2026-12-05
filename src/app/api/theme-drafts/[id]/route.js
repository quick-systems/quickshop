import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { sameOrigin } from "@/lib/same-origin";
import {
  DRAFT_SELECT,
  EDITABLE_STATUSES,
  checkSlug,
  draftDetail,
  isEditable,
  readJson,
  reviewTheme,
  validDraftId,
} from "@/lib/theme-drafts";
import { activeDeletion, cleanReason, deleteOwnTheme } from "@/lib/theme-deletion";
import { appWriter } from "@/lib/theme-app-writer";

export const dynamic = "force-dynamic";

const LOCKED = "This draft is under review and cannot be changed";

async function ownDraft(id, userId) {
  if (!validDraftId(id)) return null;
  return prisma.themeDraft.findFirst({ where: { id, ownerId: userId }, select: DRAFT_SELECT });
}

export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const draft = await ownDraft(id, user.id);
  if (!draft) return fail("Draft not found", 404);
  return ok({ draft: draftDetail(draft) });
}

export async function PATCH(request, { params }) {
  if (!sameOrigin(request)) return fail("Cross-site request blocked", 403);

  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const draft = await ownDraft(id, user.id);
  if (!draft) return fail("Draft not found", 404);
  if (!isEditable(draft)) return fail(LOCKED, 409);
  if (await activeDeletion(prisma, draft.slug)) return fail("Deletion was requested for this theme, so it cannot be changed", 409);

  const limit = await rateLimit(`theme-drafts:write:${user.id}`, 120, 60);
  if (!limit.ok) return tooMany(limit.retryAfter);

  const parsed = await readJson(request);
  if (!parsed.body) return fail(parsed.message, parsed.status);
  const body = parsed.body;

  const data = {};
  if (body.theme !== undefined) {
    const review = reviewTheme(body.theme);
    if (!review.ok) {
      return Response.json(
        { error: true, message: "Fix the highlighted fields to save", errors: review.errors, cssErrors: review.cssErrors },
        { status: review.tooLarge ? 413 : 400 }
      );
    }
    data.data = review.theme;
    data.name = review.theme.meta.name;
  }
  if (body.slug !== undefined) {
    const checked = checkSlug(body.slug);
    if (checked.error) return fail(checked.error, 400);
    if (checked.slug !== draft.slug) {
      const clash = await prisma.themeDraft.findFirst({ where: { ownerId: user.id, slug: checked.slug }, select: { id: true } });
      if (clash) return fail("You already have a draft with this slug", 409);
      data.slug = checked.slug;
    }
  }
  if (!Object.keys(data).length) return ok({ draft: draftDetail(draft) });

  try {
    const updated = await prisma.themeDraft.updateMany({
      where: { id: draft.id, ownerId: user.id, status: { in: EDITABLE_STATUSES } },
      data,
    });
    if (!updated.count) return fail(LOCKED, 409);
  } catch (err) {
    if (err?.code === "P2002") return fail("You already have a draft with this slug", 409);
    throw err;
  }

  const fresh = await ownDraft(draft.id, user.id);
  if (!fresh) return fail("Draft not found", 404);
  return ok({ draft: draftDetail(fresh) });
}

export async function DELETE(request, { params }) {
  if (!sameOrigin(request)) return fail("Cross-site request blocked", 403);

  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const draft = await ownDraft(id, user.id);
  if (!draft) return fail("Draft not found", 404);

  const limit = await rateLimit(`theme-drafts:write:${user.id}`, 120, 60);
  if (!limit.ok) return tooMany(limit.retryAfter);

  let reason = null;
  if (Number(request.headers.get("content-length")) > 0) {
    const parsed = await readJson(request, 4096);
    if (parsed.status) return fail(parsed.message, parsed.status);
    reason = cleanReason(parsed.body?.reason);
    if (reason === undefined) return fail("The reason can be at most 500 characters", 400);
  }

  const result = await deleteOwnTheme({ prisma, user, slug: draft.slug, draft, reason, writer: appWriter() });
  if (!result.ok) return Response.json({ error: true, message: result.message, code: result.code ?? null }, { status: result.status });
  return ok({ deleted: result.outcome === "deleted", outcome: result.outcome, request: result.request ?? null, closedPulls: result.closedPulls ?? [], slugReleased: result.slugReleased ?? false }, { status: result.status });
}
