import { notFound } from "next/navigation";

import ThemePreviewFrame from "@/components/storefront/ThemePreviewFrame";
import { prisma } from "@/lib/prisma";
import { showcaseLocale, showcaseSample } from "@/lib/showcase-sample";
import { storefrontLook } from "@/lib/storefront-look";
import { liveTheme, liveThemeSelect, validLiveId } from "@/lib/theme-live";

export const SHOWCASE_METADATA = {
  title: "Theme showcase",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};

/** A published theme on the homepage's demo store, in one of the showcase languages. */
export default async function ShowcasePreview({ locale, id, palette = null }) {
  if (!showcaseLocale(locale) || !validLiveId(id)) notFound();
  const row = await prisma.theme.findUnique({ where: { id }, select: liveThemeSelect() });
  const theme = row ? liveTheme(row, palette) : null;
  if (!theme) notFound();
  return <ThemePreviewFrame draftId={null} initialLook={storefrontLook(theme)} sample={showcaseSample(locale)} />;
}
