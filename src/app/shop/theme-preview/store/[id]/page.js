import { getServerSession } from "next-auth";
import { notFound } from "next/navigation";

import { authOptions } from "@/lib/auth";
import { findManageableShop } from "@/lib/shop-access";
import { applyAppearance } from "@/lib/shop-appearance";
import { loadStorefront } from "@/lib/storefront-data";
import { storefrontLook } from "@/lib/storefront-look";
import { previewSample, previewView } from "@/lib/theme-preview";
import ThemePreviewFrame from "@/components/storefront/ThemePreviewFrame";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Store preview",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};

// The shop's real storefront inside the Look editor, so new settings show on its own products.
export default async function StorePreview({ params, searchParams }) {
  const { id } = await params;
  const view = previewView((await searchParams)?.view);
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId || typeof id !== "string" || id.length > 64) notFound();
  if (!(await findManageableShop(id, userId, { id: true }))) notFound();

  const data = await loadStorefront(id);
  if (!data) notFound();
  const { shop } = data;
  // A shop without products yet still gets something to look at.
  const sample = previewSample();
  const own = data.products.length > 0;

  return (
    <ThemePreviewFrame
      previewUrl={`/api/shops/${encodeURIComponent(shop.id)}/appearance/preview`}
      initialLook={storefrontLook(applyAppearance(data.theme, shop.appearance))}
      sample={{
        shop: { id: shop.id, name: shop.name, logo: shop.logo, currency: shop.currency, locale: shop.locale, networkIp: shop.networkIp },
        products: own ? data.products : sample.products,
        categories: own ? data.categories : sample.categories,
        topBuyers: data.topBuyers.length ? data.topBuyers : sample.topBuyers,
        players: data.players,
        motd: data.motd ?? sample.motd,
      }}
      view={view}
    />
  );
}
