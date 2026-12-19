import { prisma } from "@/lib/prisma";
import { DELETION_SELECT, publicDeletion } from "@/lib/theme-deletion";
import { requireUser, ok, fail } from "@/lib/api";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { sameOrigin } from "@/lib/same-origin";
import { THEME_ROW_SELECT, isOffered } from "@/lib/theme-public";
import { THEME_LIMITS } from "@/lib/theme-schema";
import {
  DRAFT_LIMITS,
  DRAFT_SELECT,
  DRAFT_SUMMARY_SELECT,
  blankTheme,
  checkDraftName,
  checkSlug,
  draftDetail,
  draftSummary,
  readJson,
  reviewTheme,
  slugify,
  themeForBase,
  uniqueSlug,
} from "@/lib/theme-drafts";

export const dynamic = "force-dynamic";

const isUniqueViolation = (error) => error?.code === "P2002";

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;

  const rows = await prisma.themeDraft.findMany({
    where: { ownerId: user.id },
    orderBy: { updatedAt: "desc" },
    select: DRAFT_SUMMARY_SELECT,
  });
  const deletions = rows.length
    ? await prisma.themeDeletionRequest.findMany({ where: { requesterId: user.id, slug: { in: rows.map((row) => row.slug) }, status: { in: ["pending", "running", "failed"] } }, select: DELETION_SELECT })
    : [];
  const bySlug = new Map(deletions.map((row) => [row.slug, publicDeletion(row)]));
  return ok({ drafts: rows.map((row) => ({ ...draftSummary(row), deletion: bySlug.get(row.slug) ?? null })), limit: DRAFT_LIMITS.perUser });
}

export async function POST(request) {
  if (!sameOrigin(request)) return fail("Cross-site request blocked", 403);

  const { user, error } = await requireUser();
  if (error) return error;

  const limit = await rateLimit(`theme-drafts:create:${user.id}`, 10, 600);
  if (!limit.ok) return tooMany(limit.retryAfter);

  const parsed = await readJson(request, 4 * 1024);
  if (!parsed.body) return fail(parsed.message, parsed.status);
  const body = parsed.body;

  let base = null;
  if (body.baseThemeId !== undefined && body.baseThemeId !== null) {
    if (typeof body.baseThemeId !== "string" || !body.baseThemeId || body.baseThemeId.length > 64) {
      return fail("Unknown base theme", 404);
    }
    base = await prisma.theme.findUnique({ where: { id: body.baseThemeId }, select: THEME_ROW_SELECT });
    if (!base || !isOffered(base)) return fail("Unknown base theme", 404);
    // A draft is a full copy of its base. Premium themes are never a base, on any plan,
    // so nobody can republish a premium theme as a free one.
    if (base.proOnly) return fail("Premium themes can't be used as a starting point. Start from a free theme or a blank one.", 403);
  }

  const fallbackName = base ? `${base.name} copy`.slice(0, THEME_LIMITS.name) : "Untitled theme";
  const named = checkDraftName(body.name === undefined || body.name === "" ? fallbackName : body.name);
  if (named.error) return fail(named.error, 400);

  let wantedSlug = null;
  if (body.slug !== undefined && body.slug !== null && body.slug !== "") {
    const checked = checkSlug(body.slug);
    if (checked.error) return fail(checked.error, 400);
    wantedSlug = checked.slug;
  }

  const theme = base ? themeForBase(base, named.name) : blankTheme(named.name);
  const review = reviewTheme(theme);
  if (!review.ok) return fail("The base theme could not be converted into an editable theme", 422);

  try {
    const draft = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM "quicksystems"."users" WHERE "id" = ${user.id} FOR UPDATE`;
      const count = await tx.themeDraft.count({ where: { ownerId: user.id } });
      if (count >= DRAFT_LIMITS.perUser) return { capped: true };
      let slug = wantedSlug;
      if (slug) {
        const clash = await tx.themeDraft.findFirst({ where: { ownerId: user.id, slug }, select: { id: true } });
        if (clash) return { clash: true };
      } else {
        slug = await uniqueSlug(tx, user.id, slugify(named.name) || "theme");
        if (!slug) return { clash: true };
      }
      return tx.themeDraft.create({
        data: {
          ownerId: user.id,
          slug,
          name: review.theme.meta.name,
          data: review.theme,
          baseThemeId: base?.id ?? null,
          status: "draft",
        },
        select: DRAFT_SELECT,
      });
    });
    if (draft.capped) return fail(`You can keep up to ${DRAFT_LIMITS.perUser} theme drafts. Delete one to start another.`, 409);
    if (draft.clash) return fail("You already have a draft with this slug", 409);
    return ok({ draft: draftDetail(draft) }, { status: 201 });
  } catch (err) {
    if (isUniqueViolation(err)) return fail("You already have a draft with this slug", 409);
    throw err;
  }
}
