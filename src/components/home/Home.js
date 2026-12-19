"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowDown,
  faArrowRight,
  faBuildingColumns,
  faChartLine,
  faCheck,
  faCreditCard,
  faFileImport,
  faFileInvoice,
  faGlobe,
  faLock,
  faPalette,
  faTicket,
  faUsers,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { faStripe } from "@fortawesome/free-brands-svg-icons";

import "@/app/homepage.css";

import HowItWorks from "@/components/HowItWorks";
import Footer from "@/components/Footer";
import CountUp from "@/components/CountUp";
import PlanCurrencySwitch, { usePlanCurrency } from "@/components/PlanCurrencySwitch";
import { Badge, primaryButton, secondaryButton } from "@/components/dash/ui";
import { THEME_COUNT, facts } from "@/content/stats";
import { CURRENCIES } from "@/lib/currencies";
import { LOCALES } from "@/lib/locales";
import { paymentMethodLabel } from "@/lib/payment-methods";
import { planCards, priceParts } from "@/lib/plan-view";
import { formatPercent, planCatalog } from "@/lib/plans";

const fontClasses = [
  "",
  "font-title1",
  "font-title2",
  "font-title3",
];

const PLAN_CTA = {
  BASIC: { label: "Start for free", href: "/app/new" },
  PRO: { label: "Go Pro", href: "/app/account/change-plan" },
  NETWORK: { label: "Go Network", href: "/app/account/change-plan" },
};

const CATALOG = planCatalog();

const METHODS = ["card", "apple_pay", "google_pay", "blik", "p24", "ideal", "bancontact"].map(paymentMethodLabel);

const PLATFORMS = [
  { name: "Spigot", note: "1.8.8 to latest" },
  { name: "Paper", note: "1.8.8 to latest" },
  { name: "Folia", note: "Region schedulers" },
  { name: "Velocity", note: "3.3 and newer" },
  { name: "BungeeCord", note: "Through backends" },
  { name: "Waterfall", note: "Through backends" },
];

const MORE = [
  {
    icon: faGlobe,
    title: "Your own domain",
    text: "Open the store on a domain you own. The HTTPS certificate is issued for you on the first visit.",
  },
  {
    icon: faPalette,
    title: `${THEME_COUNT} themes and an editor`,
    text: "Pick a theme and a palette, or design your own look in the theme editor.",
  },
  {
    icon: faUsers,
    title: "Staff by Discord username",
    text: "Invite your team by Discord username or email. They run the shop, your payouts stay yours.",
  },
  {
    icon: faTicket,
    title: "Promo codes and vouchers",
    text: "Discount codes with use limits and end dates, and voucher codes that deliver an item for free.",
  },
  {
    icon: faChartLine,
    title: "Sales analytics",
    text: "Revenue and paid orders over 7 to 365 days, compared with the period before.",
  },
  {
    icon: faFileInvoice,
    title: "Receipts and invoices",
    text: "Buyers get a receipt by email, an invoice when you switch invoices on, and a credit note for every refund.",
  },
];

const COMPARE = [
  { topic: "Where the money goes", usual: "Collected by the platform, paid out to you later", ours: "Charged on your own Stripe account and paid out on your schedule" },
  { topic: "Platform fee", usual: "A fixed cut of every sale", ours: `${formatPercent(CATALOG.BASIC.feePercent)} on Free, ${formatPercent(CATALOG.PRO.feePercent)} on Pro, ${formatPercent(CATALOG.NETWORK.feePercent)} on Network` },
  { topic: "Payment methods", usual: "A short, fixed list", ours: "Whatever your Stripe account offers, like BLIK, iDEAL and Apple Pay" },
  { topic: "Store language", usual: "Mostly English", ours: `${LOCALES.length} languages, Stripe checkout included` },
  { topic: "Moving your catalog", usual: "Rebuilt product by product", ours: "Imported from Tebex or CraftingStore" },
];

const sectionTitle = "mt-4 text-4xl font-semibold tracking-[-0.03em] text-white md:text-5xl";
const sectionLead = "mt-4 max-w-2xl text-lg font-medium leading-relaxed text-white/50";
const card = "qs-surface rounded-2xl border border-white/[0.08] p-6 text-left sm:p-8";
const cardTitle = "text-xl font-semibold tracking-[-0.02em] text-white";
const cardText = "mt-3 text-base font-medium leading-relaxed text-white/50";
const chip = "inline-flex items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-sm font-medium text-white/75";

function Eyebrow({ children }) {
  return (
    <p className="inline-flex items-center gap-2.5 font-mono text-xs uppercase tracking-[0.16em] text-purple-400">
      <span className="qs-pip" aria-hidden="true" />
      {children}
    </p>
  );
}

function Stat({ value, decimals = 0, prefix = "", suffix = "", label, large = false }) {
  return (
    <div className="qs-surface px-3 py-6 text-center sm:px-6 sm:py-8">
      <p className={`font-semibold tracking-[-0.03em] tabular-nums text-white ${large ? "text-3xl sm:text-5xl" : "text-3xl sm:text-4xl"}`}>
        {prefix}
        <CountUp value={value} decimals={decimals} suffix={suffix} duration={1200} />
      </p>
      <p className="mt-2 text-[11px] font-medium uppercase tracking-[0.12em] text-white/45 sm:text-xs">{label}</p>
    </div>
  );
}

function StatsStrip({ usage }) {
  const grid = "grid gap-px overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.06]";
  return (
    <section aria-label="quickshop in numbers" className="px-6 pb-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3">
        {usage.length > 0 && (
          <div className={`${grid} ${usage.length === 1 ? "grid-cols-1" : usage.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
            {usage.map((item) => (
              <Stat key={item.key} large value={item.value} decimals={item.decimals ?? 0} prefix={item.prefix ?? ""} suffix={item.suffix ?? ""} label={item.label} />
            ))}
          </div>
        )}
        <div className={`${grid} grid-cols-2 md:grid-cols-4`}>
          {facts.map((fact) => (
            <Stat key={fact.key} value={fact.value} suffix={fact.suffix ?? ""} label={fact.label} />
          ))}
        </div>
      </div>
    </section>
  );
}

function MoneyFlow() {
  const steps = [
    { icon: faCreditCard, label: "Player pays" },
    { icon: faStripe, label: "Your Stripe account", accent: true },
    { icon: faBuildingColumns, label: "Your bank" },
  ];
  return (
    <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
      {steps.map((step, index) => (
        <div key={step.label} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          {index > 0 && <FontAwesomeIcon icon={faArrowRight} className="ml-4 rotate-90 text-xs text-white/25 sm:ml-0 sm:rotate-0" aria-hidden="true" />}
          <div className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 ${step.accent ? "border-purple-500/40 bg-purple-500/[0.08]" : "border-white/[0.08] bg-white/[0.03]"}`}>
            <span className={`qs-slot h-8 w-8 text-sm ${step.accent ? "qs-slot-accent" : ""}`} aria-hidden="true">
              <FontAwesomeIcon icon={step.icon} />
            </span>
            <span className="text-sm font-semibold text-white">{step.label}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function FeeLadder() {
  const rows = ["BASIC", "PRO", "NETWORK"].map((id) => CATALOG[id]);
  return (
    <div className="mt-8 grid grid-cols-3 gap-2">
      {rows.map((plan) => (
        <div key={plan.id} className={`rounded-xl border px-3 py-4 text-center ${plan.id === "NETWORK" ? "border-purple-500/40 bg-purple-500/[0.08]" : "border-white/[0.08] bg-white/[0.03]"}`}>
          <p className="text-2xl font-semibold tracking-[-0.02em] tabular-nums text-white">{formatPercent(plan.feePercent)}</p>
          <p className="mt-1 text-xs font-medium text-white/45">{plan.name}</p>
        </div>
      ))}
    </div>
  );
}

export default function Home({ usage = [] }) {
  const [currency, setCurrency] = usePlanCurrency();
  const plans = planCards(currency, CATALOG);
  const [fontCycle, setFontCycle] = useState({ index: 0, prev: null });
  const [enableFontChange, setEnableFontChange] = useState(false);

  const measureRefs = useRef([]);
  const [fontWidths, setFontWidths] = useState(null);

  useEffect(() => {
    const measure = () => {
      const widths = measureRefs.current.map((el) => (el ? el.getBoundingClientRect().width : 0));
      if (widths.length === fontClasses.length && widths.every((w) => w > 0)) {
        setFontWidths(widths);
      }
    };

    measure();
    document.fonts?.ready?.then(measure);
    document.fonts?.addEventListener?.("loadingdone", measure);
    window.addEventListener("resize", measure);
    return () => {
      document.fonts?.removeEventListener?.("loadingdone", measure);
      window.removeEventListener("resize", measure);
    };
  }, []);

  const [showLogo, setShowLogo] = useState(false);

  const [showTitleThe, setShowTitleThe] = useState(false);
  const [showTitleFuture, setShowTitleFuture] = useState(false);
  const [showTitleOf, setShowTitleOf] = useState(false);
  const [showTitleItemShops, setShowTitleItemShops] = useState(false);

  const [showFeaturesButton, setShowFeaturesButton] = useState(false);

  const animationStart = 100;
  const animationDelay = 300;

  const showTitleTexts = () => {
    setTimeout(() => setShowTitleThe(true), 100)
    setTimeout(() => setShowTitleFuture(true), 200)
    setTimeout(() => setShowTitleOf(true), 300)
    setTimeout(() => setShowTitleItemShops(true), 400)
  };

  useEffect(() => {
    setTimeout(() => setShowLogo(true), animationStart);

    setTimeout(() => showTitleTexts(), animationStart + animationDelay);
    if (showTitleItemShops) {
      setTimeout(() => {
        setEnableFontChange(true);
      }, 200);
    }

    setTimeout(() => setShowFeaturesButton(true), animationStart + (2*animationDelay));
  }, [showTitleItemShops]);

  useEffect(() => {
    if (!enableFontChange) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const interval = setInterval(() => {
      setFontCycle(({ index }) => ({
        index: (index + 1) % fontClasses.length,
        prev: index,
      }));
    }, 2200);
    return () => clearInterval(interval);
  }, [enableFontChange]);

  const slotWidth = fontWidths ? fontWidths[enableFontChange ? fontCycle.index : 0] : null;

  return (
    <div className="bg-black overflow-x-clip">
      <div className="flex min-h-[86svh] flex-col items-center justify-center px-6 pb-10 pt-28 text-center">
        <div className="flex flex-col items-center font-bold">
          <Image src="/logo.png" width={128} height={128} alt="quickshop logo" className={`duration-800 ${showLogo ? "opacity-100 translate-y-0 blur-none" : "opacity-0 -translate-y-12 blur-[8px]"} p-5`} />
          <p className={`font-bold text-5xl sm:text-6xl md:text-7xl text-white`}>
            <span className={`relative duration-800 ${showTitleThe ? "opacity-100 top-0 blur-none" : "opacity-0 -top-12 blur-[8px]"}`}>The </span>
            <span className={`relative duration-800 ${showTitleFuture ? "opacity-100 top-0 blur-none" : "opacity-0 -top-12 blur-[8px]"}`}>future </span>
            <span className={`relative duration-800 ${showTitleOf ? "opacity-100 top-0 blur-none" : "opacity-0 -top-12 blur-[8px]"}`}>of </span>
            <span className={`relative inline-block duration-800 ${showTitleItemShops ? "opacity-100 top-0 blur-none" : "opacity-0 -top-12 blur-[8px]"} font-black text-purple`}>
              <span
                className="title-swap"
                style={slotWidth ? { width: `${Math.ceil(slotWidth)}px` } : undefined}
              >
                {fontCycle.prev !== null && (
                  <span
                    key={`out-${fontCycle.index}`}
                    aria-hidden="true"
                    className={`title-font-out ${fontClasses[fontCycle.prev]}`}
                  >item shops</span>
                )}
                <span
                  key={`in-${fontCycle.index}`}
                  className={`${fontCycle.prev !== null ? "title-font-in" : ""} ${enableFontChange ? fontClasses[fontCycle.index] : ""}`}
                >item shops</span>
              </span>
              <span aria-hidden="true" className="title-measure">
                {fontClasses.map((fc, i) => (
                  <span
                    key={i}
                    ref={(el) => { measureRefs.current[i] = el; }}
                    className={fc}
                  >item shops</span>
                ))}
              </span>
            </span>
          </p>
          <p className={`duration-800 ${showFeaturesButton ? "opacity-100 translate-y-0 blur-none" : "opacity-0 -translate-y-12 blur-[8px]"} mt-6 max-w-xl text-lg md:text-xl font-medium text-white/50`}>
            A Minecraft webstore that pays you directly. Players check out with the methods they know, the money lands in your own Stripe account, and the plugin delivers in seconds.
          </p>
          <div className={`duration-800 ${showFeaturesButton ? "opacity-100 translate-y-0 blur-none" : "opacity-0 -translate-y-12 blur-[8px]"} mt-10 flex flex-col sm:flex-row items-center gap-3`}>
            <Link href="/app/new" className={`${primaryButton} qs-press w-full px-6 py-3 sm:w-auto`}>
              Start for free
            </Link>
            <Link href="#features" className={`${secondaryButton} qs-press w-full px-6 py-3 sm:w-auto`}>
              Why quickshop <FontAwesomeIcon className="bounce-arrow text-xs" icon={faArrowDown} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      <StatsStrip usage={usage} />

      <section id="features" className="scroll-mt-28 px-6 py-24 sm:py-32">
        <div className="mx-auto w-full max-w-6xl">
          <div className="text-center">
            <Eyebrow>Why quickshop</Eyebrow>
            <h2 className={sectionTitle}>Your store, your money, your rules</h2>
            <p className={`mx-auto ${sectionLead}`}>
              The parts that usually cost you the most, done differently from day one.
            </p>
          </div>

          <div className="mt-14 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <article className={`${card} lg:col-span-2`}>
              <Badge tone="pro">Biggest difference</Badge>
              <h3 className={`mt-5 ${cardTitle}`}>Paid straight into your own Stripe account</h3>
              <p className={cardText}>
                Every sale is a charge on your Stripe account, not ours. Stripe pays your balance out to your bank on your own payout schedule, so there are no payout requests and no waiting on quickshop.
              </p>
              <MoneyFlow />
            </article>

            <article className={card}>
              <h3 className={cardTitle}>Fees from 0%</h3>
              <p className={cardText}>
                The platform fee drops as you grow, down to nothing on Network. Stripe&apos;s own processing fees apply on every plan.
              </p>
              <FeeLadder />
            </article>

            <article className={card}>
              <h3 className={cardTitle}>The payment methods your players use</h3>
              <p className={cardText}>
                Switch on local methods in your Stripe dashboard and your checkout offers them.
              </p>
              <ul className="mt-6 flex flex-wrap gap-2" aria-label="Payment methods">
                {METHODS.map((label) => (
                  <li key={label} className={chip}>{label}</li>
                ))}
                <li className={`${chip} text-white/45`}>and more</li>
              </ul>
            </article>

            <article className={`${card} lg:col-span-2`}>
              <h3 className={cardTitle}>{LOCALES.length} languages, {CURRENCIES.length} currencies</h3>
              <p className={cardText}>
                Run your store in your players&apos; language, Stripe checkout included, and set prices in the currency they think in.
              </p>
              <ul className="mt-6 flex flex-wrap gap-2" aria-label="Storefront languages">
                {LOCALES.map((locale) => (
                  <li key={locale.code} lang={locale.html} className={chip}>{locale.label}</li>
                ))}
              </ul>
              <p className="mt-4 font-mono text-xs tracking-[0.08em] text-white/40">{CURRENCIES.map((currency) => currency.code).join("  ")}</p>
            </article>

            <article className={`${card} lg:col-span-2`}>
              <h3 className={cardTitle}>One plugin for every server</h3>
              <p className={cardText}>
                A single jar runs on Spigot, Paper and Folia from 1.8.8 to the newest release, and on Velocity. Networks on Velocity, BungeeCord or Waterfall route each order to the right backend server. Players get their items even when they are offline, every order runs exactly once, and the plugin tells you when a new release is out and can download the verified update.
              </p>
              <ul className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label="Supported platforms">
                {PLATFORMS.map((platform) => (
                  <li key={platform.name} className="flex items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5">
                    <span className="qs-slot h-8 w-8 text-[11px] font-semibold text-white/70" aria-hidden="true">{platform.name.slice(0, 1)}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-white">{platform.name}</span>
                      <span className="block truncate text-xs font-medium text-white/40">{platform.note}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </article>

            <article className={card}>
              <h3 className={cardTitle}>Switch without starting over</h3>
              <p className={cardText}>
                Bring your packages over from Tebex or CraftingStore with their names, prices, descriptions and images.
              </p>
              <div className="mt-8 flex items-center gap-3">
                <span className="qs-slot h-12 w-12 text-sm font-semibold text-white/70" aria-hidden="true">T</span>
                <span className="qs-slot h-12 w-12 text-sm font-semibold text-white/70" aria-hidden="true">CS</span>
                <FontAwesomeIcon icon={faArrowRight} className="text-xs text-white/25" aria-hidden="true" />
                <span className="qs-slot qs-slot-accent h-12 w-12 text-base" aria-hidden="true">
                  <FontAwesomeIcon icon={faFileImport} />
                </span>
              </div>
            </article>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {MORE.map((item) => (
              <article key={item.title} className="qs-surface flex gap-4 rounded-2xl border border-white/[0.08] p-6 text-left">
                <span className="qs-slot h-10 w-10 text-sm text-purple-300" aria-hidden="true">
                  <FontAwesomeIcon icon={item.icon} />
                </span>
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-white">{item.title}</h3>
                  <p className="mt-1.5 text-sm font-medium leading-relaxed text-white/50">{item.text}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="compare" className="scroll-mt-28 px-6 py-24 sm:py-32">
        <div className="mx-auto w-full max-w-5xl">
          <div className="text-center">
            <Eyebrow>Compare</Eyebrow>
            <h2 className={sectionTitle}>The usual way, and the quickshop way</h2>
          </div>
          <div className="mt-14 overflow-hidden rounded-2xl border border-white/[0.08] qs-surface">
            <div className="hidden grid-cols-[1fr_1.2fr_1.4fr] gap-6 border-b border-white/[0.06] bg-white/[0.015] px-6 py-3 font-mono text-[11px] uppercase tracking-[0.12em] text-white/40 md:grid">
              <span />
              <span>The usual way</span>
              <span className="text-purple-400">quickshop</span>
            </div>
            <dl className="divide-y divide-white/[0.06]">
              {COMPARE.map((row) => (
                <div key={row.topic} className="grid grid-cols-1 gap-3 px-6 py-5 md:grid-cols-[1fr_1.2fr_1.4fr] md:items-center md:gap-6">
                  <dt className="text-sm font-semibold text-white">{row.topic}</dt>
                  <dd className="flex items-start gap-3 text-sm font-medium text-white/45">
                    <FontAwesomeIcon icon={faXmark} className="mt-1 w-3 shrink-0 text-xs text-white/25" aria-hidden="true" />
                    <span><span className="sr-only">The usual way: </span>{row.usual}</span>
                  </dd>
                  <dd className="flex items-start gap-3 text-sm font-semibold text-white">
                    <FontAwesomeIcon icon={faCheck} className="mt-1 w-3 shrink-0 text-xs text-purple-400" aria-hidden="true" />
                    <span><span className="sr-only">quickshop: </span>{row.ours}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <HowItWorks />

      <div className="flex flex-col items-center scroll-mt-28 px-6 py-24 sm:py-32" id="pricing">
        <div className="w-full max-w-6xl">
          <div className="features-title text-center">
            <Eyebrow>Pricing</Eyebrow>
            <h2 className={sectionTitle}>Start free. Lower fees as you grow.</h2>
            <p className={`mx-auto ${sectionLead}`}>
              No card needed to open a shop, and every plan pays you into your own Stripe account. Free takes {formatPercent(CATALOG.BASIC.feePercent)} per sale, Pro {formatPercent(CATALOG.PRO.feePercent)} and Network {formatPercent(CATALOG.NETWORK.feePercent)}.
            </p>
            <PlanCurrencySwitch value={currency} onChange={setCurrency} className="mt-8" />
          </div>
          <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-4">
            {plans.map((plan) => {
              const primary = plan.id === "PRO";
              const price = priceParts(plan.amount, plan.currency);
              return (
                <div
                  key={plan.id}
                  className={`lift qs-surface flex flex-col rounded-2xl border p-5 text-left sm:p-8 ${
                    primary ? "border-purple-500/40 hover:border-purple-500" : "border-white/[0.08] hover:border-white/20"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-lg font-semibold text-white">{plan.name}</h3>
                    {primary && <Badge tone="pro">Most popular</Badge>}
                  </div>
                  <div className="mt-6 flex flex-wrap items-baseline gap-x-2">
                    <div className="text-4xl font-semibold tracking-[-0.03em] tabular-nums text-white">
                      {price.prefix}
                      <CountUp value={price.value} decimals={price.decimals} suffix={price.suffix} />
                    </div>
                    <div className="text-sm font-medium text-white/40">{plan.period}</div>
                  </div>
                  <p className="mt-3 text-base font-medium text-white/50">{plan.blurb}</p>
                  <ul className="mt-8 flex flex-col gap-3">
                    {plan.features.map((f) => (
                      <li
                        key={f.label}
                        className={`flex items-center gap-3 text-base font-medium ${f.on ? "text-white/80" : "text-white/25"}`}
                      >
                        <FontAwesomeIcon
                          icon={f.on ? faCheck : faXmark}
                          className={`w-3.5 shrink-0 text-sm ${f.on ? "text-purple-500" : "text-white/25"}`}
                          aria-hidden="true"
                        />
                        {f.label}
                        {!f.on && <span className="sr-only">(not included)</span>}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-auto pt-10">
                    <Link href={PLAN_CTA[plan.id].href} className={`${primary ? primaryButton : secondaryButton} qs-press w-full py-3`}>
                      {PLAN_CTA[plan.id].label}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-6 text-center text-sm font-medium text-white/40">
            Stripe&apos;s own processing fees apply on every plan. Paid plans renew monthly and can be switched or cancelled at any time.
          </p>
        </div>
      </div>

      <section className="px-6 pb-24 sm:pb-32">
        <div className="qs-surface mx-auto flex w-full max-w-6xl flex-col items-center rounded-2xl border border-white/[0.08] px-6 py-16 text-center">
          <span className="qs-slot qs-slot-accent h-14 w-14" aria-hidden="true">
            <Image src="/logo-2.png" width={28} height={28} alt="" />
          </span>
          <h2 className="mt-6 text-3xl font-semibold tracking-[-0.03em] text-white md:text-4xl">Open your store today</h2>
          <p className="mt-3 max-w-xl text-base font-medium leading-relaxed text-white/50">
            Free to start, no card needed. Connect Stripe, add your first rank and share the link with your players.
          </p>
          <div className="mt-8 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
            <Link href="/app/new" className={`${primaryButton} qs-press w-full px-6 py-3 sm:w-auto`}>
              Start for free
            </Link>
            <Link href="/docs" className={`${secondaryButton} qs-press w-full px-6 py-3 sm:w-auto`}>
              Read the docs
            </Link>
          </div>
          <p className="mt-6 flex items-center gap-2 text-xs font-medium text-white/35">
            <FontAwesomeIcon icon={faLock} className="text-[10px]" aria-hidden="true" />
            Card details are handled by Stripe and never touch quickshop.
          </p>
        </div>
      </section>

      <Footer />
    </div>
  );
}
