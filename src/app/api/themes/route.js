import { prisma } from "@/lib/prisma";
import { requireUser, ok } from "@/lib/api";

/** Replaces themes/fetch.php. */
export async function GET() {
  const { error } = await requireUser();
  if (error) return error;

  const themes = await prisma.theme.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, author: true, image: true, data: true, proOnly: true },
  });

  return ok({ themes });
}
