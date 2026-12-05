import { prisma } from "@/lib/prisma";
import { requireUser, ok } from "@/lib/api";
import { PUBLIC_CONNECTION_SELECT, loadConnection, publicConnection } from "@/lib/github-connection";
import { oauthConfig, submissionsEnabled } from "@/lib/github-oauth";
import { submissionsRepo } from "@/lib/theme-submissions";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;

  const row = await loadConnection(prisma, user.id, PUBLIC_CONNECTION_SELECT);
  const enabled = submissionsEnabled();
  return ok({
    enabled,
    configured: enabled && Boolean(oauthConfig()) && Boolean(submissionsRepo()),
    repo: submissionsRepo(),
    github: publicConnection(row),
  });
}
