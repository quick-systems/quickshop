import { headers } from "next/headers";
import { notFound } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { PLAN_FIELDS, planOf } from "@/lib/plans";
import { formatMoney } from "@/lib/currencies";
import { fetchPlayerCount } from "@/lib/mcstatus";
import { resolveStoreTheme } from "@/lib/storefront-theme";
import { storefrontLook } from "@/lib/storefront-look";
import { publicMotd } from "@/lib/motd";
import { legalPublished } from "@/lib/legal-flag";
import { renderStorefront } from "@/components/storefront/StorefrontView";
import StorefrontMotd from "@/components/storefront/StorefrontMotd";
import { storefrontText } from "@/lib/storefront-i18n";
import { storefrontProduct } from "@/lib/storefront-products";
import { customDomainHome, siteUrl } from "@/lib/custom-domain-server";

export const dynamic = "force-dynamic";

const DOMAIN_FIELDS = { customDomain: true, customDomainVerifiedAt: true };

export async function generateMetadata({ params }) {
  const { id } = await params;
  const shop = await prisma.shop.findUnique({
    where: { id },
    select: { name: true, onboardingCompleted: true, locale: true, ...DOMAIN_FIELDS, owner: { select: { ...PLAN_FIELDS } } },
  });
  if (!shop || !shop.onboardingCompleted) return { title: "Shop" };

  const home = customDomainHome(await headers(), shop);
  const url = home ?? `${siteUrl()}/shop/${id}`;
  const title = `${shop.name} - store`;
  const description = storefrontText(shop.locale, "metaDescription", { shop: shop.name });
  return {
    ...(home ? { metadataBase: new URL(home) } : {}),
    title,
    description,
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: { title, description, type: "website", url },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function Storefront({ params, searchParams }) {
  const { id } = await params;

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
      networkIp: true,
      motd: true,
      onboardingCompleted: true,
      ...DOMAIN_FIELDS,
      owner: { select: { ...PLAN_FIELDS } },
      categories: {
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        select: { id: true, name: true, icon: true },
      },
      products: {
        where: { hidden: false },
        orderBy: { createdAt: "asc" },
        select: { id: true, name: true, icon: true, price: true, categoryId: true, description: true, compareAtPrice: true, maxPerOrder: true },
      },
    },
  });

  if (!shop || !shop.onboardingCompleted) notFound();

  const home = customDomainHome(await headers(), shop);
  const players = await fetchPlayerCount(shop.networkIp);

  const themeRow = shop.theme
    ? await prisma.theme.findUnique({ where: { id: shop.theme }, select: { data: true, proOnly: true } })
    : null;
  const { theme } = resolveStoreTheme(themeRow, planOf(shop.owner), shop.themePalette);

  const topRows = await prisma.$queryRaw`
    SELECT MIN(nickname) AS nickname, SUM(price)::float8 AS total
    FROM "quicksystems"."orders"
    WHERE "shopId" = ${id} AND nickname IS NOT NULL AND "refundedAt" IS NULL AND "currency"::text = ${shop.currency}
    GROUP BY LOWER(nickname)
    HAVING SUM(price) > 0
    ORDER BY total DESC
    LIMIT 5`;
  const topBuyers = topRows.map((t) => ({
    nickname: t.nickname,
    total: formatMoney(Number(t.total), shop.currency),
  }));

  const look = storefrontLook(theme);
  const motd = publicMotd(shop.motd);
  const paid = (await searchParams)?.paid === "1";

  const products = shop.products.map((p) => storefrontProduct(p, shop.currency));

  const categories = shop.categories.map((c) => ({ id: c.id, name: c.name, icon: c.icon }));

  return renderStorefront({
    look,
    shop: { id: shop.id, name: shop.name, logo: shop.logo, currency: shop.currency, locale: shop.locale, networkIp: shop.networkIp },
    products,
    categories,
    topBuyers,
    players,
    motd: motd ? <StorefrontMotd key="motd" motd={motd} /> : null,
    paid,
    legal: legalPublished(),
    siteUrl: home ? siteUrl() : null,
  });
}
