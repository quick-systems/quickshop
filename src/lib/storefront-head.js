import { cache } from "react";

import { prisma } from "@/lib/prisma";
import { isPublished } from "@/lib/product-config";
import { DOMAIN_FIELDS } from "@/lib/storefront-data";
import { STORE_OWNER_FIELDS, STORE_SEO_FIELDS } from "@/lib/store-seo-server";
import { productIdsFromSlug } from "@/lib/store-seo";

/**
 * The shop fields a storefront's head needs, read once per request: the page's metadata and the
 * root layout's document language both ask for them. Categories are only those with a visible
 * product, for the description; the count is of visible products, for the indexing decision.
 */
export const storefrontHead = cache((id) =>
  prisma.shop.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      logo: true,
      currency: true,
      networkIp: true,
      onboardingCompleted: true,
      locale: true,
      ...DOMAIN_FIELDS,
      ...STORE_SEO_FIELDS,
      owner: { select: STORE_OWNER_FIELDS },
      categories: {
        where: { products: { some: { hidden: false } } },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        take: 8,
        select: { name: true },
      },
      _count: { select: { products: { where: { hidden: false } } } },
    },
  }),
);

/** A visible product of the shop named by a product address word, or null. Never another shop's product. */
export const storefrontProductHead = cache(async (shopId, slug) => {
  const ids = productIdsFromSlug(slug);
  if (!ids.length || typeof shopId !== "string") return null;
  const product = await prisma.product.findFirst({
    where: { id: { in: ids }, shopId, hidden: false },
    select: { id: true, name: true, description: true, icon: true, price: true, compareAtPrice: true, hidden: true, config: true, category: { select: { name: true } } },
  });
  // A product outside its publish window is not on sale, so it gets no title or preview either.
  if (!product || !isPublished(product)) return null;
  const { hidden: _hidden, config: _config, ...head } = product;
  return head;
});
