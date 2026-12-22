import { prisma } from "@/lib/prisma";
import { planOf } from "@/lib/plans";
import { formatMoney } from "@/lib/currencies";
import { fetchPlayerCount } from "@/lib/mcstatus";
import { resolveStoreTheme } from "@/lib/storefront-theme";
import { publicMotd } from "@/lib/motd";
import { isPublished } from "@/lib/product-config";
import { storefrontProduct, storeOrder } from "@/lib/storefront-products";
import { STORE_OWNER_FIELDS, STORE_SEO_FIELDS } from "@/lib/store-seo-server";

export const DOMAIN_FIELDS = { customDomain: true, customDomainVerifiedAt: true };

/**
 * Names of the products bundles include. A part is usually on sale itself and already loaded; one that is hidden
 * from the store is still delivered with the bundle, so its name is read apart, from this shop only.
 */
async function bundleNames(shopId, loaded, listed) {
  const names = new Map(loaded.map((product) => [product.id, product.name]));
  const missing = new Set();
  for (const product of listed) {
    const bundle = product.config?.bundle;
    if (!Array.isArray(bundle)) continue;
    for (const part of bundle) if (typeof part?.productId === "string" && !names.has(part.productId)) missing.add(part.productId);
  }
  if (missing.size) {
    const rows = await prisma.product.findMany({ where: { shopId, id: { in: [...missing] } }, select: { id: true, name: true } });
    for (const row of rows) names.set(row.id, row.name);
  }
  return names;
}

/**
 * Everything a storefront renders, read once. The theme comes back with the shop's palette
 * applied but not its own look settings, so callers can layer saved or unsaved settings on top.
 * extras: false skips the live player count and top buyers, which only the store home shows.
 */
export async function loadStorefront(id, { extras = true } = {}) {
  const shop = await prisma.shop.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      logo: true,
      currency: true,
      locale: true,
      theme: true,
      themePalette: true,
      appearance: true,
      networkIp: true,
      motd: true,
      ownerId: true,
      onboardingCompleted: true,
      ...DOMAIN_FIELDS,
      ...STORE_SEO_FIELDS,
      owner: { select: STORE_OWNER_FIELDS },
      categories: {
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        select: { id: true, name: true, icon: true },
      },
      products: {
        where: { hidden: false },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          name: true,
          icon: true,
          price: true,
          categoryId: true,
          description: true,
          compareAtPrice: true,
          maxPerOrder: true,
          config: true,
          stock: true,
          createdAt: true,
          hidden: true,
        },
      },
    },
  });
  if (!shop) return null;

  // One instant for the whole page, so the publish window, sales and the "New" badge all agree.
  const now = new Date();
  const listed = storeOrder(shop.products.filter((product) => isPublished(product, now)));
  const names = await bundleNames(id, shop.products, listed);

  const themeRow = shop.theme ? await prisma.theme.findUnique({ where: { id: shop.theme }, select: { data: true, proOnly: true } }) : null;
  const { theme } = resolveStoreTheme(themeRow, planOf(shop.owner), shop.themePalette);

  const [players, topRows] = await Promise.all([
    extras ? fetchPlayerCount(shop.networkIp) : null,
    !extras ? [] : prisma.$queryRaw`
      SELECT MIN(nickname) AS nickname, SUM(price)::float8 AS total
      FROM "quicksystems"."orders"
      WHERE "shopId" = ${id} AND nickname IS NOT NULL AND "refundedAt" IS NULL AND "currency"::text = ${shop.currency}
      GROUP BY LOWER(nickname)
      HAVING SUM(price) > 0
      ORDER BY total DESC
      LIMIT 5`,
  ]);

  return {
    shop,
    theme,
    players,
    topBuyers: topRows.map((row) => ({ nickname: row.nickname, total: formatMoney(Number(row.total), shop.currency) })),
    products: listed.map((product) => storefrontProduct(product, shop.currency, { now, names })),
    categories: shop.categories.map((category) => ({ id: category.id, name: category.name, icon: category.icon })),
    motd: publicMotd(shop.motd),
  };
}
