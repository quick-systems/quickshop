import LiveDemo from "@/components/marketing/LiveDemo";
import { homepageThemes } from "@/lib/homepage-themes";

const THEMES = 5;

const LABELS = {
  en: {
    label: "Live demo store",
    open: "Open the store",
    close: "Close the store",
    newTab: "Open in a new tab",
    themes: "Theme",
    poster: "The {theme} theme on the quickshop demo store",
    frame: "quickshop demo store, {theme} theme",
    caption: "A real quickshop storefront with a demo catalog. Checkout is off in the demo.",
  },
  pl: {
    label: "Sklep demo na żywo",
    open: "Otwórz sklep",
    close: "Zamknij sklep",
    newTab: "Otwórz w nowej karcie",
    themes: "Motyw",
    poster: "Motyw {theme} w sklepie demo quickshop",
    frame: "Sklep demo quickshop, motyw {theme}",
    caption: "Prawdziwy sklep quickshop z przykładowymi produktami. Płatność jest w demo wyłączona.",
  },
};

/** The demo storefront with the featured themes, or nothing when no theme can be read. */
export default async function StoreDemo({ lang = "en" }) {
  const themes = (await homepageThemes()).filter((theme) => !theme.proOnly).slice(0, THEMES);
  if (!themes.length) return null;
  return <LiveDemo themes={themes} locale={lang === "pl" ? "pl" : "en"} t={LABELS[lang] ?? LABELS.en} />;
}
