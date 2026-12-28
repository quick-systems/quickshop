import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight } from "@fortawesome/free-solid-svg-icons";

import Footer from "@/components/Footer";
import Header from "@/components/Header";
import Checkout from "@/components/home/Checkout";
import FinalCta from "@/components/home/FinalCta";
import { primaryCta } from "@/components/home/parts";
import Plugin from "@/components/home/Plugin";
import Pricing from "@/components/home/Pricing";
import Quickpay from "@/components/home/Quickpay";
import Setup from "@/components/home/Setup";
import StoreStage from "@/components/home/StoreStage";
import Studio from "@/components/home/Studio";
import Themes from "@/components/home/Themes";
import { homeCopy } from "@/content/home/copy";
import { THEME_COUNT } from "@/content/stats";
import { siteUrl } from "@/lib/custom-domain-server";
import { htmlLang } from "@/lib/locales";
import { SHOWCASE_LOCALE_CODES, SHOWCASE_LOCALES } from "@/lib/showcase-locales";
import { showcaseSample } from "@/lib/showcase-sample";

import "./home.css";

// The hero dock offers the first themes of the list, which homepageThemes() sorts with the featured ones first.
const STAGE_THEMES = 10;
// What the plugin section shows the MVP rank order running, and what the setup shows a product running.
const PLUGIN_COMMAND = "lp user Steve parent add mvp";
const SETUP_COMMAND = "lp user {player} parent add vip";

function hostOf(url) {
  try {
    return new URL(url).host;
  } catch {
    return "quickshop.kotelek.dev";
  }
}

/** The hero without the live store, for when no theme can be read. */
function PlainHero({ hero }) {
  return (
    <section id="store" aria-labelledby="hero-title" className="relative px-5 pb-20 pt-36 text-center sm:pt-44">
      <h1 id="hero-title" className="text-[2.6rem] font-semibold leading-[1.02] tracking-[-0.045em] text-white sm:text-6xl lg:text-[5.2rem]">
        <span className="block">{hero.title[0]}</span>{" "}
        <span className="qs-sheen block">{hero.title[1]}</span>
      </h1>
      <p className="mx-auto mt-5 max-w-2xl text-pretty text-base font-medium leading-relaxed text-white/55 sm:text-lg">{hero.sub}</p>
      <Link href="/app/new" className={`${primaryCta} mt-7`}>
        {hero.primary}
        <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
      </Link>
    </section>
  );
}

export default async function Home({ lang = "en", themes = [] }) {
  const copy = await homeCopy(lang);
  const themeCount = themes.length || THEME_COUNT;
  const stageThemes = themes.slice(0, STAGE_THEMES);
  // The demo store speaks the visitor's language when it has it, English otherwise.
  const storeLocale = SHOWCASE_LOCALE_CODES.includes(lang) ? lang : "en";
  const host = hostOf(siteUrl());
  // The demo catalog in the visitor's language, with art served from this site.
  const sample = showcaseSample(storeLocale, "");
  const products = sample.products;
  const currency = sample.shop.currency;
  const shop = {
    name: sample.shop.name,
    language: SHOWCASE_LOCALES.find((item) => item.code === storeLocale)?.label ?? storeLocale,
    currency,
  };
  const setupTheme = themes.find((theme) => theme.palettes.length > 1) ?? themes[0] ?? null;

  return (
    <div lang={htmlLang(lang)} className="qs-home relative overflow-x-clip">
      <Header nav={copy.nav} lang={lang} standalone />
      <main>
        {stageThemes.length > 0 ? <StoreStage themes={stageThemes} themeCount={themeCount} locale={storeLocale} hero={copy.hero} t={copy.stage} /> : <PlainHero hero={copy.hero} />}
        <Setup t={copy.setup} shop={shop} theme={setupTheme} command={SETUP_COMMAND} />
        {themes.length > 0 && (
          <Themes themes={themes} themeCount={themeCount} locale={storeLocale} lang={lang} t={copy.themes} stage={copy.stage}>
            <Studio themes={themes} locale={storeLocale} siteHost={host} t={copy.studio} />
          </Themes>
        )}
        <Checkout products={products} currency={currency} t={copy.checkout} money={copy.money} />
        <Plugin t={copy.plugin} command={PLUGIN_COMMAND} />
        <Pricing t={copy.pricing} lang={lang} />
        <Quickpay t={copy.quickpay} />
        <FinalCta t={copy.cta} />
      </main>
      <Footer copy={copy.footer} lang={lang} />
    </div>
  );
}
