import { headers } from "next/headers";
import { notFound } from "next/navigation";

import { storefrontLook } from "@/lib/storefront-look";
import { applyAppearance } from "@/lib/shop-appearance";
import { loadStorefront } from "@/lib/storefront-data";
import { storefrontHead } from "@/lib/storefront-head";
import { renderStorefront } from "@/components/storefront/StorefrontView";
import StorefrontMotd from "@/components/storefront/StorefrontMotd";
import { siteUrl } from "@/lib/custom-domain-server";
import { storeMetadata, storeStructuredData } from "@/lib/store-metadata";
import { isOpenStore, productPath, storeAddresses, storePath } from "@/lib/store-seo-server";
import { jsonLd, publicServerInfo } from "@/lib/store-seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params, searchParams }) {
  const { id } = await params;
  const shop = await storefrontHead(id);
  return storeMetadata({ shop, headers: await headers(), searchParams: (await searchParams) ?? {} });
}

export default async function Storefront({ params, searchParams }) {
  const { id } = await params;

  const data = await loadStorefront(id);
  if (!data || !isOpenStore(data.shop)) notFound();
  const { shop } = data;

  const requestHeaders = await headers();
  const address = storeAddresses(shop, requestHeaders);
  const look = storefrontLook(applyAppearance(data.theme, shop.appearance));
  const paid = (await searchParams)?.paid === "1";

  return renderStorefront({
    look,
    shop: { id: shop.id, name: shop.name, logo: shop.logo, currency: shop.currency, locale: shop.locale, networkIp: shop.networkIp },
    products: data.products.map((product) => ({ ...product, href: storePath(address.serving, productPath(product)) })),
    categories: data.categories,
    topBuyers: data.topBuyers,
    players: data.players,
    motd: data.motd ? <StorefrontMotd key="motd" motd={data.motd} /> : null,
    paid,
    siteUrl: address.servedOnCustom ? siteUrl() : null,
    home: storePath(address.serving),
    server: publicServerInfo(shop),
    structuredData: jsonLd(storeStructuredData(shop, requestHeaders)),
  });
}
