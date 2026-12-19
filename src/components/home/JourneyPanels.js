"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faStripe } from "@fortawesome/free-brands-svg-icons";
import { faCheck, faChevronDown, faCube, faFileImport, faPlug, faPlus } from "@fortawesome/free-solid-svg-icons";

import { DEMO_ART } from "@/components/home/demo";

const label = "font-mono text-[10px] uppercase tracking-[0.12em] text-white/40";
const field = "mt-1.5 flex h-9 items-center justify-between gap-2 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 text-sm font-medium text-white";

function useTicker(active, length, every) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (!active || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % length), every);
    return () => window.clearInterval(timer);
  }, [active, length, every]);
  return index;
}

// Types the text out once while active; inactive copies show it whole.
function Typed({ text, active }) {
  const [count, setCount] = useState(active ? 0 : text.length);
  useEffect(() => {
    if (!active) return undefined;
    const step = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? text.length : 1;
    let shown = 0;
    const timer = window.setInterval(() => {
      shown = Math.min(text.length, shown + step);
      setCount(shown);
      if (shown >= text.length) window.clearInterval(timer);
    }, 70);
    return () => window.clearInterval(timer);
  }, [active, text]);
  return <span className={active && count < text.length ? "qs-caret" : ""}>{text.slice(0, active ? count : text.length)}</span>;
}

function Frame({ title, badge, children }) {
  return (
    <div className="qs-panel overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-3.5">
        <p className="text-sm font-semibold text-white">{title}</p>
        {badge}
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

export function CreateShopPanel({ active }) {
  const steps = ["Game", "Name", "Language", "Currency", "Review"];
  return (
    <Frame title="New shop" badge={<span className={label}>Step 2 of 5</span>}>
      <ol className="flex items-center gap-1.5" aria-hidden="true">
        {steps.map((step, index) => (
          <li key={step} className="flex flex-1 flex-col gap-1.5">
            <span className={`h-1 rounded-full ${index <= 1 ? "bg-purple-500" : "bg-white/10"}`} />
            <span className={`hidden text-[10px] font-semibold sm:block ${index === 1 ? "text-white" : "text-white/35"}`}>{step}</span>
          </li>
        ))}
      </ol>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <p className={label}>Game</p>
          <div className={field}>
            <span className="flex items-center gap-2">
              <Image src="/icons/mc.png" width={18} height={18} alt="" /> Minecraft
            </span>
            <FontAwesomeIcon icon={faCheck} className="text-xs text-purple-300" aria-hidden="true" />
          </div>
        </div>
        <div>
          <p className={label}>Shop name</p>
          <div className={`${field} border-purple-500/60 ring-[3px] ring-purple-500/20`}>
            <Typed text="Blockhaven Network" active={active} />
          </div>
        </div>
        <div>
          <p className={label}>Store language</p>
          <div className={field}>
            English <FontAwesomeIcon icon={faChevronDown} className="text-[10px] text-white/40" aria-hidden="true" />
          </div>
        </div>
        <div>
          <p className={label}>Currency</p>
          <div className={field}>
            USD · US dollar <FontAwesomeIcon icon={faChevronDown} className="text-[10px] text-white/40" aria-hidden="true" />
          </div>
        </div>
      </div>
      <div className="mt-6 flex justify-end">
        <span className="qs-cta qs-cta-primary inline-flex h-9 items-center rounded-lg px-4 text-sm font-semibold">Continue</span>
      </div>
    </Frame>
  );
}

const TEMPLATES = ["Rank", "Rank for 30 days", "Crate key", "Money", "Give an item"];

export function ProductPanel({ active }) {
  const chip = useTicker(active, 2, 1600);
  return (
    <Frame
      title="New product"
      badge={
        <span className="inline-flex items-center gap-1.5 rounded-md border border-white/10 px-2 py-1 text-[11px] font-semibold text-white/55">
          <FontAwesomeIcon icon={faFileImport} className="text-[10px]" aria-hidden="true" /> Import from Tebex
        </span>
      }
    >
      <div className="flex gap-4">
        <span className="qs-slot qs-slot-accent relative h-20 w-20 shrink-0 sm:h-24 sm:w-24">
          <Image src={DEMO_ART.prod_mvp} alt="" fill sizes="96px" className="object-contain" />
        </span>
        <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
          <div>
            <p className={label}>Name</p>
            <div className={field}>
              <Typed text="MVP rank" active={active} />
            </div>
          </div>
          <div>
            <p className={label}>Price</p>
            <div className={field}>
              <span className="tabular-nums">9.99</span>
              <span className="font-mono text-[11px] text-white/40">USD</span>
            </div>
          </div>
        </div>
      </div>
      <p className={`${label} mt-5`}>Commands the plugin runs</p>
      <div className="mt-1.5 rounded-lg border border-white/[0.1] bg-black/50 p-3 font-mono text-[12px] leading-relaxed">
        <p>
          <span className="text-white/30">1 </span>
          <span className="text-purple-300">lp</span> <span className="text-white/80">user</span>{" "}
          <span className="rounded bg-amber-400/15 px-1 text-amber-200">{"{player}"}</span> <span className="text-white/80">parent add mvp</span>
        </p>
        <p className={`transition-opacity duration-500 ${chip === 1 ? "opacity-100" : "opacity-0"}`}>
          <span className="text-white/30">2 </span>
          <span className="text-purple-300">broadcast</span> <span className="text-white/80">&amp;a</span>
          <span className="rounded bg-amber-400/15 px-1 text-amber-200">{"{player}"}</span> <span className="text-white/80">&amp;7just bought</span>{" "}
          <span className="rounded bg-amber-400/15 px-1 text-amber-200">{"{product}"}</span>
        </p>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {TEMPLATES.map((item, index) => (
          <span
            key={item}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold ${
              index === 0 ? "border-purple-500/40 bg-purple-500/10 text-purple-200" : "border-white/[0.08] text-white/45"
            }`}
          >
            <FontAwesomeIcon icon={faPlus} className="text-[8px]" aria-hidden="true" /> {item}
          </span>
        ))}
      </div>
    </Frame>
  );
}

// Swatches in the shape of real theme palettes: background, card, accent, accent two.
const LOOKS = [
  { name: "Violet", bg: "#0b0b0f", card: "#15151b", accent: "#611aa8", accent2: "#a855f7", fg: "#fff" },
  { name: "Teal", bg: "#05131a", card: "#0b2230", accent: "#0e9f8a", accent2: "#5eead4", fg: "#f0fdfa" },
  { name: "Rose", bg: "#1a0c14", card: "#2a1320", accent: "#db2777", accent2: "#f9a8d4", fg: "#fff1f7" },
  { name: "Light", bg: "#f6f6f8", card: "#ffffff", accent: "#4f46e5", accent2: "#818cf8", fg: "#111118" },
];

export function ThemePanel({ active }) {
  const index = useTicker(active, LOOKS.length, 1800);
  const look = LOOKS[index];
  return (
    <Frame title="Appearance" badge={<span className={label}>Example looks</span>}>
      <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
        <ul className="flex gap-1.5 sm:flex-col">
          {LOOKS.map((item, i) => (
            <li
              key={item.name}
              className={`flex flex-1 items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors duration-500 sm:flex-none ${
                i === index ? "border-purple-500/50 bg-purple-500/10 text-white" : "border-white/[0.06] text-white/45"
              }`}
            >
              <span className="grid h-4 w-4 shrink-0 grid-cols-2 overflow-hidden rounded-full border border-white/20" aria-hidden="true">
                {[item.bg, item.card, item.accent, item.accent2].map((color) => (
                  <span key={color} style={{ background: color }} />
                ))}
              </span>
              <span className="hidden sm:inline">{item.name}</span>
            </li>
          ))}
        </ul>
        <div
          className="overflow-hidden rounded-xl border border-white/10 p-4 transition-colors duration-700"
          style={{ background: look.bg, color: look.fg }}
          aria-hidden="true"
        >
          <div className="h-16 rounded-lg transition-[background] duration-700" style={{ background: `radial-gradient(ellipse at 50% 0%, ${look.accent}, transparent 75%)` }} />
          <p className="-mt-8 text-center text-sm font-black">Blockhaven Network</p>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {["prod_vip", "prod_key_epic", "prod_trail"].map((id) => (
              <div key={id} className="overflow-hidden rounded-lg transition-colors duration-700" style={{ background: look.card }}>
                <div className="relative aspect-[16/10]">
                  <Image src={DEMO_ART[id]} alt="" fill sizes="80px" className="object-contain" />
                </div>
                <div className="p-1.5">
                  <span className="block h-4 rounded transition-colors duration-700" style={{ background: look.accent }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Frame>
  );
}

const PAY_METHODS = ["Card", "Apple Pay", "Google Pay", "BLIK", "Przelewy24", "iDEAL"];

export function ConnectPanel({ active }) {
  const lit = useTicker(active, PAY_METHODS.length + 2, 450);
  return (
    <Frame
      title="Payouts and plugin"
      badge={
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" /> Ready to sell
        </span>
      }
    >
      <div className="flex items-center gap-3 rounded-xl border border-[#635bff]/30 bg-[#635bff]/[0.08] p-3.5">
        <FontAwesomeIcon icon={faStripe} className="text-3xl text-[#8f84ff]" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white">Your Stripe account</p>
          <p className="text-xs font-medium text-white/50">Sales are charged here and paid out to your bank</p>
        </div>
        <FontAwesomeIcon icon={faCheck} className="text-sm text-emerald-300" aria-hidden="true" />
      </div>
      <p className={`${label} mt-5`}>Payment methods from your Stripe settings</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {PAY_METHODS.map((item, index) => (
          <span
            key={item}
            className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors duration-300 ${
              index < lit || !active ? "border-white/15 bg-white/[0.06] text-white" : "border-white/[0.06] text-white/30"
            }`}
          >
            {item}
          </span>
        ))}
      </div>
      <div className="mt-5 flex items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5">
        <span className="qs-slot qs-slot-accent h-9 w-9 text-sm" aria-hidden="true">
          <FontAwesomeIcon icon={faPlug} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white">quickshop plugin</p>
          <p className="truncate font-mono text-[11px] text-white/45">plugins/quickshop/config.yml · key pasted</p>
        </div>
        <FontAwesomeIcon icon={faCheck} className="text-sm text-emerald-300" aria-hidden="true" />
      </div>
    </Frame>
  );
}

const ORDERS = [
  { player: "Steve", item: "MVP rank", price: "$9.99" },
  { player: "Alex", item: "Epic key", price: "$2.99" },
  { player: "Jeb_", item: "Particle trail", price: "$3.49" },
  { player: "Notch", item: "Vote key x5", price: "$1.49" },
];

export function SellingPanel({ active }) {
  const fresh = useTicker(active, ORDERS.length, 1400);
  return (
    <Frame title="Orders" badge={<span className={label}>Example data</span>}>
      <ul className="divide-y divide-white/[0.06]">
        {ORDERS.map((order, index) => (
          <li key={order.player} className="flex items-center gap-3 py-2.5">
            <span className="qs-slot h-8 w-8 text-[11px] text-white/60" aria-hidden="true">
              <FontAwesomeIcon icon={faCube} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-white">{order.item}</span>
              <span className="block truncate text-xs font-medium text-white/40">{order.player}</span>
            </span>
            <span className="text-sm font-semibold tabular-nums text-white">{order.price}</span>
            <span
              className={`inline-flex w-[5.5rem] items-center justify-end gap-1.5 text-[11px] font-bold transition-colors duration-500 ${
                active && index === fresh ? "text-amber-300" : "text-emerald-300"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${active && index === fresh ? "bg-amber-300" : "bg-emerald-400"}`} aria-hidden="true" />
              {active && index === fresh ? "Delivering" : "Delivered"}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex items-end gap-1 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3" aria-hidden="true">
        {[22, 30, 26, 38, 34, 46, 42, 55, 50, 63, 58, 72, 68, 80].map((h, i) => (
          <span key={i} className="flex-1 rounded-sm bg-gradient-to-t from-purple-700/60 to-purple-400" style={{ height: `${h * 0.7}px`, opacity: 0.35 + i * 0.045 }} />
        ))}
      </div>
    </Frame>
  );
}
