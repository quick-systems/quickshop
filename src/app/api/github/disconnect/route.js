import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { sameOrigin } from "@/lib/same-origin";
import { loadConnection, revokeGithubGrant } from "@/lib/github-connection";
import { eventRow } from "@/lib/theme-submissions";

export const dynamic = "force-dynamic";

export async function POST(request) {
  if (!sameOrigin(request)) return fail("Cross-site request blocked", 403);

  const { user, error } = await requireUser();
  if (error) return error;

  const limit = await rateLimit(`github:disconnect:${user.id}`, 10, 600);
  if (!limit.ok) return tooMany(limit.retryAfter);

  const row = await loadConnection(prisma, user.id);
  if (!row) return ok({ disconnected: true, revoked: false });

  await prisma.githubConnection.deleteMany({ where: { userId: user.id } });

  const revoked = await revokeGithubGrant(row);

  await prisma.themeEvent.create({
    data: eventRow({ actorId: user.id, action: "github_disconnected", detail: { login: row.githubLogin, revoked } }),
  });

  return ok({ disconnected: true, revoked });
}
