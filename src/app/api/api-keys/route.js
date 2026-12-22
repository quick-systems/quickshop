import { prisma } from "@/lib/prisma";
import { requireUser, requireOwnedShop, ok, fail } from "@/lib/api";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { sameOrigin } from "@/lib/same-origin";
import { featureCheck, planDenied } from "@/lib/entitlements";
import { planAllows } from "@/lib/plans";
import { API_KEY_WHERE, MAX_API_KEYS, newApiKey } from "@/lib/api-keys";

// Network REST API keys of the signed-in seller. Listing and revoking work on any plan, so a seller who
// downgraded can still clean up; creating one needs API access (Network).

const FIELDS = {
  id: true,
  keyPrefix: true,
  label: true,
  shopId: true,
  lastUsedAt: true,
  createdAt: true,
  shop: { select: { id: true, name: true } },
};

function publicKey(row) {
  return {
    id: row.id,
    prefix: row.keyPrefix,
    label: row.label ?? null,
    shopId: row.shopId ?? null,
    shopName: row.shop?.name ?? null,
    lastUsedAt: row.lastUsedAt ?? null,
    createdAt: row.createdAt,
  };
}

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;

  const rows = await prisma.credential.findMany({
    where: { userId: user.id, ...API_KEY_WHERE },
    orderBy: { createdAt: "asc" },
    select: FIELDS,
  });

  return ok({ keys: rows.map(publicKey), allowed: planAllows(user, "apiAccess"), max: MAX_API_KEYS });
}

export async function POST(request) {
  if (!sameOrigin(request)) return fail("Cross-site request blocked", 403);
  const { user, error } = await requireUser();
  if (error) return error;

  const denied = featureCheck(user, "apiAccess");
  if (denied) return planDenied(denied);

  const body = await request.json().catch(() => null);
  const rawShop = body && typeof body === "object" ? body.shop_id : undefined;
  if (rawShop != null && (typeof rawShop !== "string" || !rawShop)) return fail("shop_id must be a string");
  const rawLabel = body && typeof body === "object" ? body.label : undefined;
  if (rawLabel != null && typeof rawLabel !== "string") return fail("The name must be text");
  const label = rawLabel?.trim().slice(0, 60) || null;

  const limit = await rateLimit(`api-key-create:${user.id}`, 10, 3600, { failClosed: true });
  if (!limit.ok) return tooMany(limit.retryAfter);

  // Only the owner of a store can give out read access to it, so a key is scoped to owned stores only.
  let shopId = null;
  if (rawShop) {
    const shop = await requireOwnedShop(rawShop, user.id, { id: true });
    if (!shop) return fail("Unknown shop", 404);
    shopId = shop.id;
  }

  const { key, keyHash, keyPrefix } = newApiKey();
  const created = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "quicksystems"."users" WHERE "id" = ${user.id} FOR UPDATE`;
    const count = await tx.credential.count({ where: { userId: user.id, ...API_KEY_WHERE } });
    if (count >= MAX_API_KEYS) return null;
    return tx.credential.create({ data: { userId: user.id, shopId, keyHash, keyPrefix, label }, select: FIELDS });
  });
  if (!created) return fail(`You can keep at most ${MAX_API_KEYS} API keys. Revoke one you no longer use first.`, 409);

  // The key itself is returned this once; only its hash is stored.
  return ok({ key: { ...publicKey(created), value: key } }, { status: 201 });
}
