import ShowcasePreview, { SHOWCASE_METADATA } from "../ShowcasePreview";

export const revalidate = 300;
export const dynamicParams = true;
// Prerendered: the root layout gets no request headers here, so <html lang> stays English
// (the store inside carries its own lang).
export const dynamic = "force-static";

export function generateStaticParams() {
  return [];
}

export const metadata = SHOWCASE_METADATA;

export default async function ShowcasePalettePreview({ params }) {
  const { locale, id, palette } = await params;
  return <ShowcasePreview locale={locale} id={id} palette={palette} />;
}
