import Home from "@/components/home/Home";
import { homepageUsage } from "@/lib/homepage-stats";
import { homepageThemes } from "@/lib/homepage-themes";

export const revalidate = 3600;

const TITLE = "quickshop - the Minecraft webstore that pays you directly";
const DESCRIPTION =
  "Open a free webstore for your Minecraft server. Payments go straight to your own Stripe account, fees go down to 0%, players pay with BLIK, iDEAL, Apple Pay and more, in 19 languages and 13 currencies, and one plugin delivers on Spigot, Paper, Folia and Velocity.";

export const metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "quickshop",
    url: "/",
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: "/logo.png", width: 512, height: 512, alt: "quickshop" }],
  },
  twitter: {
    card: "summary",
    title: TITLE,
    description: "A Minecraft webstore that pays you directly into your own Stripe account. Free to start, fees from 0%.",
    images: ["/logo.png"],
  },
};

export default async function Page() {
  const [usage, themes] = await Promise.all([homepageUsage(), homepageThemes()]);
  return <Home usage={usage} themes={themes} />;
}
