import Footer from "@/components/Footer";
import Header from "@/components/Header";
import Checkout from "@/components/home/Checkout";
import FinalCta from "@/components/home/FinalCta";
import Plugin from "@/components/home/Plugin";
import Pricing from "@/components/home/Pricing";
import Products from "@/components/home/Products";
import Quickpay from "@/components/home/Quickpay";
import Showcase from "@/components/home/Showcase";
import StoreStage from "@/components/home/StoreStage";
import Story from "@/components/home/Story";
import Studio from "@/components/home/Studio";
import { homeCopy } from "@/content/home/copy";
import { THEME_COUNT } from "@/content/stats";
import { siteUrl } from "@/lib/custom-domain-server";
import { FEATURED_THEMES } from "@/lib/homepage-themes";
import { showcaseSample } from "@/lib/showcase-sample";

import "./home.css";

const STAGE_THEMES = 10;
// What the plugin section shows the MVP rank order running.
const PLUGIN_COMMAND = "lp user Steve parent add mvp";

function hostOf(url) {
  try {
    return new URL(url).host;
  } catch {
    return "quickshop.kotelek.dev";
  }
}

export default function Home({ lang = "en", themes = [] }) {
  const copy = homeCopy(lang);
  const themeCount = themes.length || THEME_COUNT;
  const stageThemes = themes.filter((theme) => FEATURED_THEMES.includes(theme.id)).slice(0, STAGE_THEMES);
  const storeLocale = lang === "pl" ? "pl" : "en";
  const host = hostOf(siteUrl());
  // The demo catalog in the visitor's language, with art served from this site.
  const sample = showcaseSample(storeLocale, "");
  const categoryName = (id) => sample.categories.find((category) => category.id === id)?.name ?? "";
  const products = sample.products.map((product) => ({
    ...product,
    category: categoryName(product.categoryId),
  }));
  const mvp = products.find((product) => product.id === "prod_mvp") ?? products[0];
  const currency = sample.shop.currency;
  const hasThemes = themes.length > 0;

  return (
    <div lang={lang} className="relative overflow-x-clip bg-[#050507]">
      <Header nav={copy.nav} lang={lang} standalone />
      <main>
        {stageThemes.length > 0 && <StoreStage themes={stageThemes} themeCount={themeCount} locale={storeLocale} hero={copy.hero} t={copy.stage} />}
        {hasThemes && (
          <Story
            themes={themes}
            product={{
              name: mvp.name,
              priceLabel: mvp.priceLabel,
              art: mvp.icon,
              category: mvp.category,
            }}
            t={copy.story}
            lang={lang}
          />
        )}
        {hasThemes && <Showcase themes={themes} themeCount={themeCount} locale={storeLocale} t={copy.showcase} stage={copy.stage} />}
        {hasThemes && <Studio themes={themes} locale={storeLocale} siteHost={host} t={copy.studio} />}
        <Products products={products} currency={currency} t={copy.products} />
        <Checkout products={products} currency={currency} t={copy.checkout} />
        <Plugin t={copy.plugin} command={PLUGIN_COMMAND} />
        <Pricing t={copy.pricing} lang={lang} />
        <Quickpay t={copy.quickpay} />
        <FinalCta themes={themes} t={copy.cta} />
      </main>
      <Footer copy={copy.footer} lang={lang} />
    </div>
  );
}
