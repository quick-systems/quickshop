import { notFound } from "next/navigation";

import { LegalFlagProvider } from "@/components/legal/LegalFlag";
import ThemePreviewFrame from "@/components/storefront/ThemePreviewFrame";
import { storefrontLook } from "@/lib/storefront-look";
import { captureThemesDir, loadCaptureTheme, STILL_CSS, stillFlag, validCaptureSlug } from "@/lib/theme-capture";
import { previewSample } from "@/lib/theme-preview";
import { applyPalette, hasPalette } from "@/lib/theme-schema";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Theme capture",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};

export default async function ThemeCapture({ params, searchParams }) {
  const dir = captureThemesDir();
  if (!dir) notFound();
  const { slug } = await params;
  if (!validCaptureSlug(slug)) notFound();
  const query = await searchParams;
  const loaded = await loadCaptureTheme(dir, slug);
  if (!loaded.ok) {
    return (
      <main data-capture-error={slug} style={{ padding: 24, fontFamily: "monospace" }}>
        {loaded.errors.slice(0, 20).map((error, index) => (
          <p key={index}>{error}</p>
        ))}
      </main>
    );
  }

  const palette = typeof query?.palette === "string" ? query.palette : null;
  if (palette && palette !== "default" && !hasPalette(loaded.theme, palette)) {
    return (
      <main data-capture-error={slug} style={{ padding: 24, fontFamily: "monospace" }}>
        <p>palette {palette.slice(0, 24)} is not defined in theme.json</p>
      </main>
    );
  }

  return (
    <LegalFlagProvider published>
      {stillFlag(query?.still) && <style>{STILL_CSS}</style>}
      <ThemePreviewFrame draftId={null} initialLook={storefrontLook(applyPalette(loaded.theme, palette))} sample={previewSample()} />
    </LegalFlagProvider>
  );
}
