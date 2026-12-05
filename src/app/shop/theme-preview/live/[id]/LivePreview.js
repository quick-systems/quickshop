import { notFound } from "next/navigation";

import ThemePreviewFrame from "@/components/storefront/ThemePreviewFrame";
import { prisma } from "@/lib/prisma";
import { storefrontLook } from "@/lib/storefront-look";
import { liveTheme, liveThemeSelect, validLiveId } from "@/lib/theme-live";
import { previewSample } from "@/lib/theme-preview";

export const LIVE_METADATA = {
  title: "Theme live preview",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};

export default async function LivePreview({ id, palette = null }) {
  if (!validLiveId(id)) notFound();
  const row = await prisma.theme.findUnique({ where: { id }, select: liveThemeSelect() });
  const theme = row ? liveTheme(row, palette) : null;
  if (!theme) notFound();
  return <ThemePreviewFrame draftId={null} initialLook={storefrontLook(theme)} sample={previewSample()} />;
}
