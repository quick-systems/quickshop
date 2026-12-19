import Home from "@/components/home/Home";
import { getHomeLang } from "@/lib/home-lang-server";
import { homepageThemes } from "@/lib/homepage-themes";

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

// English or Polish per visitor (saved choice, country, browser), so the page renders per request;
// the theme list behind it is cached.
export default async function Page() {
  const [lang, themes] = await Promise.all([getHomeLang(), homepageThemes()]);
  return <Home lang={lang} themes={themes} />;
}
