import { headers } from "next/headers";
import { notFound } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { PLAN_FIELDS } from "@/lib/plans";
import { storefrontLook } from "@/lib/storefront-look";
import { applyAppearance } from "@/lib/shop-appearance";
import { DOMAIN_FIELDS, loadStorefront } from "@/lib/storefront-data";
import { renderStorefront } from "@/components/storefront/StorefrontView";
import StorefrontMotd from "@/components/storefront/StorefrontMotd";
import { storefrontText } from "@/lib/storefront-i18n";
import { customDomainHome, siteUrl } from "@/lib/custom-domain-server";

export const dynamic = "force-dynamic";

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

  const data = await loadStorefront(id);
  if (!data || !data.shop.onboardingCompleted) notFound();
  const { shop } = data;

  const home = customDomainHome(await headers(), shop);
  const look = storefrontLook(applyAppearance(data.theme, shop.appearance));
  const paid = (await searchParams)?.paid === "1";

  return renderStorefront({
    look,
    shop: { id: shop.id, name: shop.name, logo: shop.logo, currency: shop.currency, locale: shop.locale, networkIp: shop.networkIp },
    products: data.products,
    categories: data.categories,
    topBuyers: data.topBuyers,
    players: data.players,
    motd: data.motd ? <StorefrontMotd key="motd" motd={data.motd} /> : null,
    paid,
    siteUrl: home ? siteUrl() : null,
  });
}
