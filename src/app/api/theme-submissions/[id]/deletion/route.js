import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { sameOrigin } from "@/lib/same-origin";
import { readJson } from "@/lib/theme-drafts";
import { cleanReason, deleteOwnTheme } from "@/lib/theme-deletion";
import { appWriter } from "@/lib/theme-app-writer";

export const dynamic = "force-dynamic";

const ID = /^[a-z0-9]{8,40}$/i;

export async function POST(request, { params }) {
  if (!sameOrigin(request)) return fail("Cross-site request blocked", 403);
  const { user, error } = await requireUser();
  if (error) return error;
  const limit = await rateLimit(`theme-deletion:${user.id}`, 10, 3600);
  if (!limit.ok) return tooMany(limit.retryAfter);

  const { id } = await params;
  const submission = ID.test(String(id)) ? await prisma.themeSubmission.findFirst({ where: { id, ownerId: user.id }, select: { id: true, slug: true, draftId: true } }) : null;
  if (!submission) return fail("Submission not found", 404);

  const parsed = await readJson(request, 4096);
  if (parsed.status) return fail(parsed.message, parsed.status);
  const reason = cleanReason(parsed.body?.reason);
  if (reason === undefined) return fail("The reason can be at most 500 characters", 400);

  const result = await deleteOwnTheme({ prisma, user, slug: submission.slug, reason, writer: appWriter() });
  if (!result.ok) return Response.json({ error: true, message: result.message, code: result.code ?? null }, { status: result.status });
  return ok({ outcome: result.outcome, request: result.request ?? null, closedPulls: result.closedPulls ?? [], slugReleased: result.slugReleased ?? false }, { status: result.status });
}
