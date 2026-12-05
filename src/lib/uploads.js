import { prisma } from "@/lib/prisma";
import { deleteShopUpload, ownShopUploadKey } from "@/lib/r2";

export async function releaseShopUpload(url, shopId) {
  if (!url || !ownShopUploadKey(url, shopId)) return false;
  const [shops, products, categories] = await Promise.all([
    prisma.shop.count({ where: { id: shopId, logo: url } }),
    prisma.product.count({ where: { shopId, icon: url } }),
    prisma.category.count({ where: { shopId, icon: url } }),
  ]);
  if (shops || products || categories) return false;
  return deleteShopUpload(url, shopId);
}
