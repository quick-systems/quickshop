import { prisma } from "@/lib/prisma";

/**
 * Authenticates a server-plugin request.
 *
 * The plugin sends an `x-api-key` header holding a credential value and a
 * `shop_id`. The credential must exist and its owner must own that shop, so a
 * key can only ever touch its own shops. Returns `{ shop }` or `{ error }`.
 */
export async function authPluginShop(request, shopId) {
  const key = request.headers.get("x-api-key");
  if (!key) return { error: { message: "Missing API key", status: 401 } };
  if (!shopId) return { error: { message: "Missing shop_id", status: 400 } };

  const credential = await prisma.credential.findUnique({
    where: { value: key },
    select: { id: true, userId: true },
  });
  if (!credential) return { error: { message: "Invalid API key", status: 401 } };

  const shop = await prisma.shop.findFirst({
    where: { id: shopId, ownerId: credential.userId },
    select: { id: true, name: true },
  });
  if (!shop) return { error: { message: "No shop with that id for this key", status: 404 } };

  // Best-effort "last seen" stamps - never block the request on them. The
  // credential stamp answers "has this key ever worked"; the shop stamp answers
  // "is a plugin polling for this shop", which the credential cannot when one
  // key serves several shops. Both feed the dashboard's connection status.
  const seenAt = new Date();
  prisma.credential
    .update({ where: { id: credential.id }, data: { lastUsedAt: seenAt } })
    .catch(() => {});
  prisma.shop
    .update({ where: { id: shop.id }, data: { lastPluginAt: seenAt } })
    .catch(() => {});

  return { shop, userId: credential.userId };
}
