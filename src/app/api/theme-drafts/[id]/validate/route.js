import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { sameOrigin } from "@/lib/same-origin";
import { readJson, reviewTheme, validDraftId } from "@/lib/theme-drafts";

export const dynamic = "force-dynamic";

export async function POST(request, { params }) {
  if (!sameOrigin(request)) return fail("Cross-site request blocked", 403);

  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const draft = validDraftId(id)
    ? await prisma.themeDraft.findFirst({ where: { id, ownerId: user.id }, select: { id: true } })
    : null;
  if (!draft) return fail("Draft not found", 404);

  const limit = await rateLimit(`theme-drafts:validate:${user.id}`, 240, 60);
  if (!limit.ok) return tooMany(limit.retryAfter);

  const parsed = await readJson(request);
  if (!parsed.body) return fail(parsed.message, parsed.status);

  const review = reviewTheme(parsed.body.theme);
  if (review.tooLarge) return fail(review.errors[0].message, 413);
  return ok({ valid: review.ok, errors: review.errors, cssErrors: review.cssErrors });
}
