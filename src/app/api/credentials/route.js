import { prisma } from "@/lib/prisma";
import { requireUser, ok, fail } from "@/lib/api";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { sameOrigin } from "@/lib/same-origin";
import { findManageableShop } from "@/lib/shop-access";
import { newPluginKey } from "@/lib/plugin-keys";

const MAX_CREDENTIALS = 10;

const PUBLIC_FIELDS = {
  id: true,
  keyPrefix: true,
  label: true,
  shopId: true,
  lastUsedAt: true,
  createdAt: true,
  shop: { select: { id: true, name: true } },
};

function publicCredential(row) {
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
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
    select: PUBLIC_FIELDS,
  });

  return ok({ credentials: rows.map(publicCredential) });
}

export async function POST(request) {
  if (!sameOrigin(request)) return fail("Cross-site request blocked", 403);
  const { user, error } = await requireUser();
  if (error) return error;

  const body = await request.json().catch(() => null);
  const rawShop = body && typeof body === "object" ? body.shop_id : undefined;
  if (rawShop != null && (typeof rawShop !== "string" || !rawShop)) return fail("shop_id must be a string");

  const limit = await rateLimit(`credential-create:${user.id}`, 10, 3600, { failClosed: true });
  if (!limit.ok) return tooMany(limit.retryAfter);

  let shopId = null;
  if (rawShop) {
    const shop = await findManageableShop(rawShop, user.id, { id: true });
    if (!shop) return fail("Unknown shop", 404);
    shopId = shop.id;
  }

  const { key, keyHash, keyPrefix } = newPluginKey();
  const credential = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "quicksystems"."users" WHERE "id" = ${user.id} FOR UPDATE`;
    const count = await tx.credential.count({ where: { userId: user.id } });
    if (count >= MAX_CREDENTIALS) return null;
    return tx.credential.create({
      data: { userId: user.id, shopId, keyHash, keyPrefix },
      select: PUBLIC_FIELDS,
    });
  });
  if (!credential) return fail(`You can keep at most ${MAX_CREDENTIALS} credentials. Delete one you no longer use first.`, 409);

  return ok({ credential: { ...publicCredential(credential), value: key }, credential_id: credential.id }, { status: 201 });
}
