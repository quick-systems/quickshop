import { randomBytes } from "node:crypto";

import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { sameOrigin } from "@/lib/same-origin";

const MAX_CREDENTIALS = 10;

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;

  const credentials = await prisma.credential.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
    select: { id: true, value: true, lastUsedAt: true, createdAt: true },
  });

  return ok({ credentials });
}

export async function POST(request) {
  if (!sameOrigin(request)) return fail("Cross-site request blocked", 403);
  const { user, error } = await requireUser();
  if (error) return error;

  const limit = await rateLimit(`credential-create:${user.id}`, 10, 3600, { failClosed: true });
  if (!limit.ok) return tooMany(limit.retryAfter);

  const credential = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "quicksystems"."users" WHERE "id" = ${user.id} FOR UPDATE`;
    const count = await tx.credential.count({ where: { userId: user.id } });
    if (count >= MAX_CREDENTIALS) return null;
    return tx.credential.create({
      data: { userId: user.id, value: randomBytes(32).toString("hex") },
      select: { id: true, value: true, createdAt: true },
    });
  });
  if (!credential) return fail(`You can keep at most ${MAX_CREDENTIALS} credentials. Delete one you no longer use first.`, 409);

  return ok({ credential, credential_id: credential.id }, { status: 201 });
}
