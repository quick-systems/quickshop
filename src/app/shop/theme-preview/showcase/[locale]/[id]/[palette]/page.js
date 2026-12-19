import ShowcasePreview, { SHOWCASE_METADATA } from "../ShowcasePreview";

export const revalidate = 300;
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

export const metadata = SHOWCASE_METADATA;

export default async function ShowcasePalettePreview({ params }) {
  const { locale, id, palette } = await params;
  return <ShowcasePreview locale={locale} id={id} palette={palette} />;
}
