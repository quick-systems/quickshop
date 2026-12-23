import { notFound } from "next/navigation";

import ThemePreviewFrame from "@/components/storefront/ThemePreviewFrame";
import { storefrontLook } from "@/lib/storefront-look";
import { captureThemesDir, loadCaptureTheme, STILL_CSS, stillFlag, validCaptureSlug } from "@/lib/theme-capture";
import { previewSample, previewView } from "@/lib/theme-preview";
import { applyPalette, hasPalette } from "@/lib/theme-schema";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Theme capture",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};

// ?items=1..5 keeps only the first products (a small store has no search bar and fewer cards), ?logo=0 drops the
// logo and ?pictures=0 the product pictures: theme authors check those stores too.
function captureSample(query) {
  const sample = previewSample();
  const items = Number.parseInt(String(query?.items ?? ""), 10);
  if (Number.isInteger(items) && items >= 1 && items < sample.products.length) sample.products = sample.products.slice(0, items);
  if (String(query?.logo ?? "") === "0") sample.shop.logo = null;
  if (String(query?.pictures ?? "") === "0") sample.products = sample.products.map((product) => ({ ...product, icon: null }));
  return sample;
}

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
    <>
      {stillFlag(query?.still) && <style>{STILL_CSS}</style>}
      <ThemePreviewFrame draftId={null} initialLook={storefrontLook(applyPalette(loaded.theme, palette))} sample={captureSample(query)} view={previewView(query?.view)} />
    </>
  );
}
