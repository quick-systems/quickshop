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

  const seenAt = new Date();
  prisma.credential
    .update({ where: { id: credential.id }, data: { lastUsedAt: seenAt } })
    .catch(() => {});
  prisma.shop
    .update({ where: { id: shop.id }, data: { lastPluginAt: seenAt } })
    .catch(() => {});

  return { shop, userId: credential.userId };
}
