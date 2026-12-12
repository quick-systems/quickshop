"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowDown, faArrowRight, faShieldHalved, faTags, faUser, faFile, faCheck, faXmark } from "@fortawesome/free-solid-svg-icons";

import "./homepage.css";

import HowItWorks from "@/components/HowItWorks";
import Footer from "@/components/Footer";
import { PLATFORM_FEE_PERCENT } from "@/lib/config";
import Spotlight from "@/components/Spotlight";
import CountUp from "@/components/CountUp";

const fontClasses = [
  "",
  "font-title1",
  "font-title2",
  "font-title3",
];

const FEATURES = [
  {
    icon: faShieldHalved,
    side: "card-left",
    title: "Fast & secure payments",
    text: "Stripe handles every transaction, so checkout, refunds and payouts run on infrastructure your customers already trust.",
    href: "#how-it-works",
    cta: "How it works",
  },
  {
    icon: faTags,
    side: "card-right",
    title: "Your money, your account",
    text: `Payments land in your own Stripe account, not ours. No setup cost, no monthly fee, just ${PLATFORM_FEE_PERCENT}% per sale plus Stripe's fees.`,
    href: "#pricing",
    cta: "See pricing",
  },
  {
    icon: faUser,
    side: "card-left",
    title: "Built to be simple",
    text: "Create a shop, add items, share the link with your players. No hosting, no dashboards full of settings you will never touch.",
    href: "/auth",
    cta: "Try it out",
  },
  {
    icon: faFile,
    side: "card-right",
    title: "Documented",
    text: "Guides and examples for every part of the platform, from your first item to automated delivery.",
    href: "/docs",
    cta: "Read the docs",
  },
];

const PLANS = [
  {
    side: "card-left",
    name: "Basic",
    price: "$0",
    period: "per month",
    blurb: `Everything you need to open your first shop. ${PLATFORM_FEE_PERCENT}% per sale plus Stripe's fees.`,
    cta: "Start for free",
    href: "/app/new",
    primary: false,
    features: [
      { label: "No platform fees", on: false },
      { label: "Unlimited items", on: true },
      { label: "Fast & secure checkout", on: true },
      { label: "Up to 10 stores", on: true },
      { label: "Exclusive shop themes", on: false },
      { label: "Advanced sales analytics", on: false },
      { label: "Early access to new features", on: false },
      { label: "24/7 customer support", on: false },
    ],
  },
  {
    side: "card-right",
    name: "Pro",
    price: "$4.99",
    period: "per month",
    blurb: `Keep every sale: 0% platform fees, unlimited stores and exclusive themes. Only Stripe's fees apply.`,
    cta: "Go Pro",
    href: "/app/new",
    primary: true,
    features: [
      { label: "No platform fees", on: true },
      { label: "Unlimited items", on: true },
      { label: "Fast & secure checkout", on: true },
      { label: "Unlimited stores", on: true },
      { label: "Exclusive shop themes", on: true },
      { label: "Advanced sales analytics", on: true },
      { label: "Early access to new features", on: true },
      { label: "24/7 customer support", on: true },
    ],
  },
];

export default function Home() {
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
      <div className="bg-black flex flex-col items-center justify-center h-full min-h-screen text-center px-6">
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
            Create a free item shop for your Minecraft server. Payments handled by Stripe, delivery handled by us.
          </p>
          <div className={`duration-800 ${showFeaturesButton ? "opacity-100 translate-y-0 blur-none" : "opacity-0 -translate-y-12 blur-[8px]"} mt-10 flex flex-col sm:flex-row items-center gap-3`}>
            <Link href="/app/new" className="shine w-full sm:w-auto rounded-xl bg-purple px-6 py-3 text-base font-bold text-white transition-colors duration-300 hover:bg-purple-500">
              Start for free
            </Link>
            <Link href="#features" className="w-full sm:w-auto rounded-xl border border-white/10 bg-[#0d0d0f] px-6 py-3 text-base font-semibold text-white/80 duration-300 hover:border-purple-500/40 hover:text-white">
              See more <FontAwesomeIcon className="bounce-arrow ml-2" icon={faArrowDown} />
            </Link>
          </div>
        </div>
      </div>

      <div className="bg-black flex flex-col items-center justify-center min-h-screen scroll-mt-28 px-6 py-24" id="features">
        <div className="w-full max-w-5xl">
          <div className="features-title text-center">
            <p className="font-mono text-xs tracking-[0.3em] text-purple-500">FEATURES</p>
            <h2 className="mt-4 text-4xl md:text-5xl font-black text-white">Everything you need to sell</h2>
            <p className="mx-auto mt-4 max-w-xl text-lg font-medium text-white/50">
              A shop that is live in minutes, with the payment and delivery parts already solved.
            </p>
          </div>
          <div className="mt-14 grid grid-cols-1 md:grid-cols-2 gap-4">
            {FEATURES.map((f) => (
              <Spotlight
                key={f.title}
                className={`${f.side} group lift flex flex-col rounded-2xl border border-white/10 bg-[#0d0d0f] p-8 text-left hover:border-purple-500/40`}
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-purple-500">
                  <FontAwesomeIcon icon={f.icon} />
                </div>
                <h3 className="mt-6 text-lg font-bold text-white">{f.title}</h3>
                <p className="mt-3 text-base font-medium text-white/50">{f.text}</p>
                <Link
                  href={f.href}
                  className="mt-auto pt-8 inline-flex items-center gap-2 text-sm font-bold text-white/70 duration-300 hover:text-purple-500"
                >
                  {f.cta}
                  <FontAwesomeIcon icon={faArrowRight} className="text-xs transition-[translate] duration-300 group-hover:translate-x-1" />
                </Link>
              </Spotlight>
            ))}
          </div>
        </div>
      </div>

      <HowItWorks />

      <div className="bg-black flex flex-col items-center justify-center min-h-screen scroll-mt-28 px-6 py-24" id="pricing">
        <div className="w-full max-w-4xl">
          <div className="features-title text-center">
            <p className="font-mono text-xs tracking-[0.3em] text-purple-500">PRICING</p>
            <h2 className="mt-4 text-4xl md:text-5xl font-black text-white">Start free. Go Pro for 0% fees.</h2>
            <p className="mx-auto mt-4 max-w-xl text-lg font-medium text-white/50">
              No card needed to open a shop. You get paid into your own Stripe account. Basic takes {PLATFORM_FEE_PERCENT}% per sale, Pro takes nothing.
            </p>
          </div>
          <div className="mt-14 grid grid-cols-1 lg:grid-cols-2 gap-4">
            {PLANS.map((plan) => (
              <Spotlight
                key={plan.name}
                className={`${plan.side} lift flex flex-col rounded-2xl border p-8 text-left ${
                  plan.primary
                    ? "border-purple-500/40 bg-[#0d0d0f] hover:border-purple-500"
                    : "border-white/10 bg-[#0d0d0f] hover:border-white/25"
                }`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white">{plan.name}</h3>
                  {plan.primary && (
                    <div className="rounded-full border border-purple-500/40 px-3 py-1 text-xs font-bold text-purple-500">
                      Most popular
                    </div>
                  )}
                </div>
                <div className="mt-6 flex items-baseline gap-2">
                  <div className="text-4xl font-black text-white">
                    {plan.price.startsWith("$") ? (
                      <>
                        $<CountUp value={Number(plan.price.slice(1))} decimals={plan.price.includes(".") ? 2 : 0} />
                      </>
                    ) : (
                      plan.price
                    )}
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
                        className={`text-sm ${f.on ? "text-purple-500" : "text-white/25"}`}
                      />
                      {f.label}
                    </li>
                  ))}
                </ul>
                <Link
                  href={plan.href}
                  className={`mt-auto pt-10 w-full`}
                >
                  <div
                    className={`flex w-full items-center justify-center rounded-xl px-4 py-3 text-base font-bold duration-300 ${
                      plan.primary
                        ? "bg-purple text-white hover:bg-purple-500"
                        : "border border-white/10 bg-white/5 text-white/80 hover:border-white/25 hover:text-white"
                    }`}
                  >
                    {plan.cta}
                  </div>
                </Link>
              </Spotlight>
            ))}
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}
