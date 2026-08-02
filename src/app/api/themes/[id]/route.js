import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";

/** Replaces themes/get.php. */
export async function GET(request, { params }) {
  const { error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const theme = await prisma.theme.findUnique({
    where: { id },
    select: { id: true, name: true, author: true, image: true, data: true, proOnly: true },
  });

  if (!theme) return fail("Unknown theme", 404);
  return ok({ theme });
}
