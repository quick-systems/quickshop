// Homepage sections reused on the marketing pages, in the page's language: the simulated
// checkout (demo catalog, nothing is charged), the plugin network diagram and the plan comparison.

import Checkout from "@/components/home/Checkout";
import Plugin from "@/components/home/Plugin";
import Pricing from "@/components/home/Pricing";
import { homeCopy } from "@/content/home/copy";
import { showcaseSample } from "@/lib/showcase-sample";

export async function CheckoutDemo({ lang = "en" }) {
  const copy = await homeCopy(lang);
  // Demo art is served from this site, so the address stays relative.
  const sample = showcaseSample(lang === "pl" ? "pl" : "en", "");
  return <Checkout products={sample.products} currency={sample.shop.currency} t={copy.checkout} money={copy.money} />;
}

export async function PluginDemo({ lang = "en" }) {
  return <Plugin t={(await homeCopy(lang)).plugin} command="lp user Steve parent add mvp" />;
}

export async function PlanComparison({ lang = "en", expanded = false }) {
  return <Pricing t={(await homeCopy(lang)).pricing} lang={lang} expanded={expanded} />;
}
