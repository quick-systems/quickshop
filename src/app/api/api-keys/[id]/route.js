import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { sameOrigin } from "@/lib/same-origin";
import { API_KEY_WHERE } from "@/lib/api-keys";

// Revoking works on any plan, so a key can always be switched off.
export async function DELETE(request, { params }) {
  if (!sameOrigin(request)) return fail("Cross-site request blocked", 403);
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const { count } = await prisma.credential.deleteMany({ where: { id, userId: user.id, ...API_KEY_WHERE } });
  if (!count) return fail("Unknown API key", 404);
  return ok({ deleted: true });
}
