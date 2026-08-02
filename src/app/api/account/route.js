import { timingSafeEqual } from "node:crypto";

import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";

/** Compares two tokens without leaking their contents through timing. */
function tokenMatches(given, stored) {
  const a = Buffer.from(String(given));
  const b = Buffer.from(String(stored));
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Replaces users/DELETE.php.
 *
 * The old endpoint took an email and a token from the query string. Here the
 * account being deleted is always the one in the session, and the emailed token
 * still has to match, so a leaked link alone is not enough. The token carries
 * its own expiry (see /api/account/delete-request), so an old link in a mailbox
 * cannot be replayed months later.
 */
export async function DELETE(request) {
  const { user, error } = await requireUser();
  if (error) return error;

  const token = request.nextUrl.searchParams.get("token");
  if (!user.deleteToken || !token || !tokenMatches(token, user.deleteToken)) {
    return fail("This confirmation link is not valid", 403);
  }

  const expiresAt = Number(user.deleteToken.split(".")[1]);
  if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) {
    await prisma.user.update({ where: { id: user.id }, data: { deleteToken: null } });
    return fail("This confirmation link has expired - start the removal again", 403);
  }

  // Shops, products, orders, credentials and sessions cascade from the user.
  await prisma.user.delete({ where: { id: user.id } });
  return ok({ deleted: true });
}
