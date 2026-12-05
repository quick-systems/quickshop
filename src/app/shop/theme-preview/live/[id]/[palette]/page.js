import LivePreview, { LIVE_METADATA } from "../LivePreview";

export const revalidate = 300;
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

export const metadata = LIVE_METADATA;

export default async function LivePalettePreview({ params }) {
  const { id, palette } = await params;
  return <LivePreview id={id} palette={palette} />;
}
