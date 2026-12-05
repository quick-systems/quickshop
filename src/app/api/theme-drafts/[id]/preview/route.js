import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { sameOrigin } from "@/lib/same-origin";
import { storefrontLook } from "@/lib/storefront-look";
import { readJson, reviewTheme, validDraftId } from "@/lib/theme-drafts";
import { applyPalette } from "@/lib/theme-schema";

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

  const limit = await rateLimit(`theme-drafts:preview:${user.id}`, 240, 60);
  if (!limit.ok) return tooMany(limit.retryAfter);

  const parsed = await readJson(request);
  if (!parsed.body) return fail(parsed.message, parsed.status);

  const review = reviewTheme(parsed.body.theme);
  if (!review.ok) {
    return Response.json(
      { error: true, message: "The theme has errors", errors: review.errors, cssErrors: review.cssErrors },
      { status: review.tooLarge ? 413 : 400, headers: { "Cache-Control": "no-store" } }
    );
  }
  const palette = typeof parsed.body.palette === "string" ? parsed.body.palette.slice(0, 24) : null;
  return ok({ look: storefrontLook(applyPalette(review.theme, palette)) }, { headers: { "Cache-Control": "no-store" } });
}
