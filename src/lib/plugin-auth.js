import { prisma } from "@/lib/prisma";
import { shopAccessWhere } from "@/lib/shop-access";
import { hashPluginKey, sameKeyHash } from "@/lib/plugin-keys";

export async function authPluginShop(request, shopId) {
  const key = request.headers.get("x-api-key");
  if (!key) return { error: { message: "Missing API key", status: 401 } };
  if (typeof shopId !== "string" || !shopId) return { error: { message: "Missing shop_id", status: 400 } };

  const keyHash = hashPluginKey(key);
  const credential = await prisma.credential.findUnique({
    where: { keyHash },
    select: { id: true, userId: true, shopId: true, keyHash: true },
  });
  if (!sameKeyHash(keyHash, credential?.keyHash)) return { error: { message: "Invalid API key", status: 401 } };

  const noShop = { error: { message: "No shop with that id for this key", status: 404 } };
  if (credential.shopId && credential.shopId !== shopId) return noShop;

  const shop = await prisma.shop.findFirst({
    where: { id: shopId, ...shopAccessWhere(credential.userId) },
    select: { id: true, name: true },
  });
  if (!shop) return noShop;

  return { shop, userId: credential.userId, credentialId: credential.id };
}

/**
 * Stamps "last used" on the key and "last seen" on the shop. Called only once a
 * request passed both the key check and the rate limit, so a refused or
 * throttled request never makes the dashboard read "Plugin connected".
 */
export function markPluginSeen(auth) {
  if (!auth?.shop?.id || !auth.credentialId) return;
  const seenAt = new Date();
  prisma.credential
    .update({ where: { id: auth.credentialId }, data: { lastUsedAt: seenAt } })
    .catch(() => {});
  prisma.shop
    .update({ where: { id: auth.shop.id }, data: { lastPluginAt: seenAt } })
    .catch(() => {});
}
