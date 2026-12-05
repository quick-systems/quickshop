import { prisma } from "@/lib/prisma";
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
  return ok({ enabled: submissionsEnabled(), submissions: rows.map(publicSubmission) });
}
