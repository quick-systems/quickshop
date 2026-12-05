import LivePreview, { LIVE_METADATA } from "./LivePreview";

export const revalidate = 300;
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

export const metadata = LIVE_METADATA;

export default async function LiveThemePreview({ params }) {
  const { id } = await params;
  return <LivePreview id={id} />;
}
