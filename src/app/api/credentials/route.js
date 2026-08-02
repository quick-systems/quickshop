import { randomBytes } from "node:crypto";

import { prisma } from "@/lib/prisma";
import { requireUser, ok } from "@/lib/api";

/** Replaces credentials/get_all.php. */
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

/** Replaces credentials/add.php. The value is generated server-side now: the
 *  old flow let the browser choose the key it would later authenticate with. */
export async function POST() {
  const { user, error } = await requireUser();
  if (error) return error;

  const credential = await prisma.credential.create({
    data: { userId: user.id, value: randomBytes(32).toString("hex") },
    select: { id: true, value: true, createdAt: true },
  });

  return ok({ credential, credential_id: credential.id }, { status: 201 });
}
