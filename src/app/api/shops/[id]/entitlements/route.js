import { requireUser, ok, fail } from "@/lib/api";
import { shopEntitlements, shopOwner } from "@/lib/entitlements";
import { shopRole } from "@/lib/shop-roles";

export const dynamic = "force-dynamic";

// What the store's plan allows and how much of each limit it uses, for the dashboard's meters and locks.
// The routes that add or change things check the same facts again on their own.
export async function GET(request, { params }) {
  const { user, error } = await requireUser();
  if (error) return error;

  const { id } = await params;
  const role = await shopRole(id, user.id);
  if (!role) return fail("Unknown shop", 404);

  const owner = await shopOwner(id);
  if (!owner) return fail("Unknown shop", 404);
  return ok({ role, ...(await shopEntitlements(id, owner)) });
}
