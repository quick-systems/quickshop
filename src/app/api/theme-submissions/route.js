import { prisma } from "@/lib/prisma";
import { DELETION_SELECT, publicDeletion } from "@/lib/theme-deletion";
import { requireUser, ok } from "@/lib/api";
import { submissionsEnabled } from "@/lib/github-oauth";
import { SUBMISSION_SELECT, publicSubmission } from "@/lib/theme-submissions";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;

  const rows = await prisma.themeSubmission.findMany({
    where: { ownerId: user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: SUBMISSION_SELECT,
  });
  const deletions = rows.length
    ? await prisma.themeDeletionRequest.findMany({ where: { slug: { in: [...new Set(rows.map((row) => row.slug))] } }, orderBy: { createdAt: "desc" }, select: DELETION_SELECT })
    : [];
  const latest = new Map();
  for (const row of deletions) if (!latest.has(row.slug)) latest.set(row.slug, publicDeletion(row));
  return ok({ enabled: submissionsEnabled(), submissions: rows.map((row) => ({ ...publicSubmission(row), deletion: latest.get(row.slug) ?? null })) });
}
