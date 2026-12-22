import { prisma } from "@/lib/prisma";
import { deleteShopUpload, ownShopUploadKey } from "@/lib/r2";

export async function releaseShopUpload(url, shopId) {
  if (!url || !ownShopUploadKey(url, shopId)) return false;
  const [shops, products, categories, favicons] = await Promise.all([
    prisma.shop.count({ where: { id: shopId, logo: url } }),
    prisma.product.count({ where: { shopId, icon: url } }),
    prisma.category.count({ where: { shopId, icon: url } }),
    // The store's favicon (branding, kept in shops.storefront) may be the same upload as its logo.
    prisma.shop.count({ where: { id: shopId, storefront: { path: ["branding", "favicon"], equals: url } } }),
  ]);
  if (shops || products || categories || favicons) return false;
  return deleteShopUpload(url, shopId);
}
