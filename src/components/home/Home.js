import Image from "next/image";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faLock } from "@fortawesome/free-solid-svg-icons";

import Footer from "@/components/Footer";
import CountUp from "@/components/CountUp";
import Capabilities from "@/components/home/Capabilities";
import Customize from "@/components/home/Customize";
import Ecosystem from "@/components/home/Ecosystem";
import HeroVisual from "@/components/home/HeroVisual";
import Journey from "@/components/home/Journey";
import Pricing from "@/components/home/Pricing";
import StorefrontDemo from "@/components/home/StorefrontDemo";
import { demoCatalog } from "@/components/home/demo";
import { SectionHead } from "@/components/home/parts";
import { focusRing } from "@/components/dash/ui";
import { THEME_COUNT, facts } from "@/content/stats";
import { LOCALES } from "@/lib/locales";
import { formatPercent, planCatalog } from "@/lib/plans";
import { storefrontStrings } from "@/lib/storefront-i18n";
import { previewSample } from "@/lib/theme-preview";

const CATALOG = planCatalog();
const LOWEST_FEE = Math.min(...Object.values(CATALOG).map((plan) => plan.feePercent));

const HEADLINE = [
  ["Your", "server's", "store,"],
  ["paid", "straight", "to", "you."],
];

const STEPS = [
  { title: "Create your shop", text: "Give it a name, pick the store language and the currency you sell in. Minecraft is set up for you." },
  { title: "Add your products", text: "Ranks, keys and cosmetics, each with a price, an image and the commands the plugin runs. Or import your catalog from Tebex or CraftingStore." },
  { title: "Make it yours", text: `Install one of ${THEME_COUNT} themes and a palette, add your logo, an announcement and your live player count.` },
  { title: "Connect Stripe and your server", text: "Connect your Stripe account so payments land with you, then drop the plugin into your server and paste its key." },
  { title: "Start selling", text: "Share the link. The plugin delivers every order, even to players who are offline, and Stripe pays out to your bank." },
];

const primaryCta = `qs-cta qs-cta-primary inline-flex h-12 items-center justify-center gap-2 rounded-xl px-6 text-[15px] font-semibold ${focusRing}`;
const ghostCta = `qs-cta qs-cta-ghost inline-flex h-12 items-center justify-center gap-2 rounded-xl px-6 text-[15px] font-semibold ${focusRing}`;

function languageSamples() {
  return LOCALES.map((locale) => ({ code: locale.code, html: locale.html, label: locale.label, text: storefrontStrings(locale.code)("addToCart") }));
}

function Hero({ catalog }) {
  let word = 0;
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden px-5 pb-20 pt-32 sm:px-6 sm:pb-28 sm:pt-40">
      <div className="qs-hero-light" aria-hidden="true" />
      <div className="relative mx-auto flex max-w-4xl flex-col items-center text-center">
        <Link
          href="#demo"
          className={`qs-enter group inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1 pr-3.5 text-[13px] font-medium text-white/70 transition-colors hover:border-purple-400/40 hover:text-white ${focusRing}`}
          style={{ "--d": "0ms" }}
        >
          <span className="rounded-full bg-purple-500/20 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-purple-200">Minecraft</span>
          See a live store
          <FontAwesomeIcon icon={faArrowRight} className="text-[10px] transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>

        <h1 id="hero-title" className="mt-8 text-balance text-[2.75rem] font-semibold leading-[0.98] tracking-[-0.045em] text-white sm:text-7xl md:text-[5.5rem]">
          {HEADLINE.map((line, row) => (
            <span key={row} className="block">
              {line.map((text) => {
                const index = word++;
                return (
                  <span key={text} className={`qs-word ${row === 1 ? "qs-sheen" : ""}`} style={{ "--i": index }}>
                    {text}
                    {" "}
                  </span>
                );
              })}
            </span>
          ))}
        </h1>

        <p className="qs-enter mt-7 max-w-2xl text-pretty text-lg font-medium leading-relaxed text-white/55 sm:text-xl" style={{ "--d": "650ms" }}>
          A Minecraft webstore your players enjoy buying from. They check out with the methods they know, every sale is charged on your own Stripe account, and the plugin delivers in seconds.
        </p>

        <div className="qs-enter mt-10 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row" style={{ "--d": "800ms" }}>
          <Link href="/app/new" className={`${primaryCta} w-full sm:w-auto`}>
            Start for free <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
          </Link>
          <Link href="#how-it-works" className={`${ghostCta} w-full sm:w-auto`}>
            How it works
          </Link>
        </div>
        <p className="qs-enter mt-5 text-[13px] font-medium text-white/35" style={{ "--d": "900ms" }}>
          Free plan · no card needed · fees from {formatPercent(LOWEST_FEE)}
        </p>
      </div>

      <div className="qs-enter relative mt-16 sm:mt-24" style={{ "--d": "950ms" }}>
        <HeroVisual catalog={catalog} />
      </div>
    </section>
  );
}

function Stats({ usage }) {
  const items = [
    ...usage.map((item) => ({ key: item.key, value: item.value, decimals: item.decimals ?? 0, prefix: item.prefix ?? "", suffix: item.suffix ?? "", label: item.label })),
    ...facts.map((fact) => ({ key: fact.key, value: fact.value, decimals: 0, prefix: "", suffix: fact.suffix ?? "", label: fact.label })),
  ];
  return (
    <section aria-label="quickshop in numbers" className="px-5 sm:px-6">
      <div className="mx-auto w-full max-w-6xl border-y border-white/[0.06]">
        <dl className="grid grid-cols-2 sm:grid-cols-3 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none" data-reveal-stagger>
          {items.map((item) => (
            <div key={item.key} className="flex flex-col items-center gap-1.5 px-3 py-8 text-center">
              <dt className="order-2 font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">{item.label}</dt>
              <dd className="order-1 text-3xl font-semibold tabular-nums tracking-[-0.03em] text-white">
                {item.prefix}
                <CountUp value={item.value} decimals={item.decimals} suffix={item.suffix} duration={1400} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className="px-5 pb-24 sm:px-6 sm:pb-28">
      <div className="qs-panel qs-ring relative mx-auto w-full max-w-6xl overflow-hidden border-transparent px-6 py-20 text-center sm:py-28" data-reveal="scale">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_50%_110%,rgba(147,51,234,0.45),transparent_70%)]" />
        <div aria-hidden="true" className="qs-pixel-field pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_60%_70%_at_50%_100%,#000,transparent)]" />
        <div className="relative mx-auto flex max-w-2xl flex-col items-center">
          <span className="qs-float" style={{ "--d": "0ms" }}>
            <span className="qs-slot qs-slot-accent h-20 w-20 shadow-[0_0_50px_-6px_rgba(168,85,247,0.8)]" aria-hidden="true">
              <Image src="/logo.png" width={56} height={56} alt="" />
            </span>
          </span>
          <h2 id="cta-title" className="mt-8 text-balance text-4xl font-semibold tracking-[-0.04em] text-white sm:text-6xl">
            Open your store <span className="qs-sheen">tonight</span>
          </h2>
          <p className="mt-5 max-w-xl text-pretty text-lg font-medium leading-relaxed text-white/55">
            Free to start, no card needed. Connect Stripe, add your first rank and share the link with your players.
          </p>
          <div className="mt-10 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
            <Link href="/app/new" className={`${primaryCta} w-full sm:w-auto`}>
              Start for free <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
            </Link>
            <Link href="/docs" className={`${ghostCta} w-full sm:w-auto`}>
              Read the docs
            </Link>
          </div>
          <p className="mt-8 flex items-center gap-2 text-xs font-medium text-white/35">
            <FontAwesomeIcon icon={faLock} className="text-[10px]" aria-hidden="true" />
            Card details are handled by Stripe and never touch quickshop.
          </p>
        </div>
      </div>
    </section>
  );
}

export default function Home({ usage = [], themes = [] }) {
  const sample = previewSample();
  const catalog = demoCatalog(sample);

  return (
    <div className="overflow-x-clip bg-[#050507]">
      <Hero catalog={catalog} />
      <Stats usage={usage} />

      {themes.length > 0 && (
        <section id="demo" aria-labelledby="demo-title" className="relative scroll-mt-24 px-5 pt-24 sm:px-6 sm:pt-28">
          <div className="mx-auto w-full max-w-6xl">
            <SectionHead
              id="demo-title"
              eyebrow="Live demo"
              title="Try a real store before you open yours"
              lead="This is the storefront your players get, running with a demo catalog. Switch themes and palettes, try it as a phone, add things to the cart."
            />
            <div className="mt-14" data-reveal="up">
              <StorefrontDemo themes={themes} />
            </div>
          </div>
        </section>
      )}

      <section id="how-it-works" aria-labelledby="how-title" className="relative scroll-mt-24 pt-24 sm:pt-28">
        <div className="px-5 sm:px-6">
          <SectionHead
            id="how-title"
            eyebrow="How it works"
            title="From zero to first sale in five steps"
            lead="No servers to host and no web skills needed. Here is the whole path, screen by screen."
          />
        </div>
        <div className="mt-14 lg:mt-0">
          <Journey steps={STEPS} />
        </div>
      </section>

      <Capabilities languages={languageSamples()} />
      <Customize />

      <section id="pricing" aria-labelledby="pricing-title" className="relative scroll-mt-24 px-5 py-24 sm:px-6 sm:py-28">
        <div className="mx-auto w-full max-w-6xl">
          <SectionHead
            id="pricing-title"
            eyebrow="Pricing"
            title="Start free. Lower fees as you grow."
            lead={`No card needed to open a shop, and every plan pays you into your own Stripe account. Free takes ${formatPercent(CATALOG.BASIC.feePercent)} per sale, Pro ${formatPercent(CATALOG.PRO.feePercent)} and Network ${formatPercent(CATALOG.NETWORK.feePercent)}.`}
          />
          <div className="mt-12">
            <Pricing />
          </div>
        </div>
      </section>

      <Ecosystem />
      <FinalCta />
      <Footer />
    </div>
  );
}
