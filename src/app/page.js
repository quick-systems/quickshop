import Home from "@/components/home/Home";
import HomeJsonLd from "@/components/marketing/HomeJsonLd";
import { getHomeLang } from "@/lib/home-lang-server";
import { homepageThemes } from "@/lib/homepage-themes";

// The page renders in any of the 19 store languages per visitor. Its title, description and
// preview cards speak English or Polish; the other languages read the English ones.
const META = {
  en: {
    title: "quickshop - the Minecraft webstore that pays you directly",
    description:
      "quickshop for Minecraft is a free webstore for your server. Payments go straight to your own Stripe account, fees go down to 0%, players pay with BLIK, iDEAL, Apple Pay and more, in 19 languages and 13 currencies, and one plugin delivers on Spigot, Paper, Folia and Velocity.",
    card: "A Minecraft webstore that pays you directly into your own Stripe account. Free to start, fees from 0%.",
    locale: "en_US",
  },
  pl: {
    title: "quickshop - itemshop Minecraft, który płaci bezpośrednio tobie",
    description:
      "quickshop Minecraft to darmowy itemshop dla twojego serwera. Płatności trafiają prosto na twoje konto Stripe, prowizja spada do 0%, gracze płacą przez BLIK, iDEAL, Apple Pay i nie tylko, w 19 językach i 13 walutach, a jeden plugin wydaje zakupy na Spigot, Paper, Folia i Velocity.",
    card: "Itemshop Minecraft, który płaci bezpośrednio na twoje konto Stripe. Start za darmo, prowizja od 0%.",
    locale: "pl_PL",
  },
};

export async function generateMetadata() {
  const lang = await getHomeLang();
  const meta = META[lang] ?? META.en;
  return {
    title: { absolute: meta.title },
    description: meta.description,
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      siteName: "quickshop",
      url: "/",
      locale: meta.locale,
      title: meta.title,
      description: meta.description,
      images: [{ url: "/logo.png", width: 512, height: 512, alt: "quickshop" }],
    },
    twitter: {
      card: "summary",
      title: meta.title,
      description: meta.card,
      images: ["/logo.png"],
    },
  };
}

// One of 19 languages per visitor (saved choice, country, browser), so the page renders per request;
// the theme list behind it is cached.
export default async function Page() {
  const [lang, themes] = await Promise.all([getHomeLang(), homepageThemes()]);
  return (
    <>
      <HomeJsonLd lang={lang} />
      <Home lang={lang} themes={themes} />
    </>
  );
}
