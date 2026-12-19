"use client";

import { useId, useState } from "react";
import Image from "next/image";

import { DEMO_ART } from "@/components/home/demo";

// A few of the theme editor's real options (src/lib/theme-contract.js), applied to a small store.
const PALETTES = [
  { id: "violet", name: "Violet", bg: "#0b0b0f", card: "#15151b", accent: "#611aa8", accent2: "#a855f7", fg: "#ffffff", muted: "#9a9aa6" },
  { id: "teal", name: "Teal", bg: "#04151b", card: "#0a2530", accent: "#0f8f7d", accent2: "#5eead4", fg: "#effffb", muted: "#86b5ad" },
  { id: "ember", name: "Ember", bg: "#140b07", card: "#231410", accent: "#c2410c", accent2: "#fdba74", fg: "#fff7ed", muted: "#b59580" },
  { id: "light", name: "Light", bg: "#f5f5f7", card: "#ffffff", accent: "#4338ca", accent2: "#818cf8", fg: "#111118", muted: "#6b6b78" },
];
const CARDS = ["solid", "glass", "outline", "flat"];
const NAVIGATION = ["tabs", "pills", "cards"];
const BUTTONS = ["rounded", "pill", "square"];
const ITEMS = [
  { id: "prod_vip", name: "VIP rank", price: "$4.99" },
  { id: "prod_mvp", name: "MVP rank", price: "$9.99" },
  { id: "prod_key_epic", name: "Epic key", price: "$2.99" },
];

function Options({ label, value, options, onChange, render }) {
  const id = useId();
  return (
    <div>
      <p id={id} className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">
        {label}
      </p>
      <div role="radiogroup" aria-labelledby={id} className="mt-2 flex flex-wrap gap-1.5">
        {options.map((option) => {
          const key = typeof option === "string" ? option : option.id;
          const on = key === value;
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(key)}
              className={`qs-press inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border px-2.5 text-xs font-semibold capitalize transition-colors duration-300 outline-none focus-visible:ring-2 focus-visible:ring-purple-500/60 ${
                on ? "border-purple-400/60 bg-purple-500/15 text-white" : "border-white/[0.08] bg-white/[0.02] text-white/55 hover:border-white/20 hover:text-white"
              }`}
            >
              {render ? render(option) : key}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function cardStyle(kind, p, radius) {
  const base = { borderRadius: radius, transition: "all .5s cubic-bezier(.16,1,.3,1)" };
  if (kind === "glass") return { ...base, background: `color-mix(in srgb, ${p.card} 55%, transparent)`, border: `1px solid color-mix(in srgb, ${p.fg} 14%, transparent)`, backdropFilter: "blur(8px)" };
  if (kind === "outline") return { ...base, background: "transparent", border: `1px solid color-mix(in srgb, ${p.fg} 22%, transparent)` };
  if (kind === "flat") return { ...base, background: `color-mix(in srgb, ${p.fg} 5%, ${p.bg})`, border: "1px solid transparent" };
  return { ...base, background: p.card, border: `1px solid color-mix(in srgb, ${p.fg} 8%, transparent)` };
}

export default function ThemeLab() {
  const [paletteId, setPalette] = useState("violet");
  const [card, setCard] = useState("solid");
  const [nav, setNav] = useState("tabs");
  const [button, setButton] = useState("rounded");
  const [radius, setRadius] = useState(14);
  const p = PALETTES.find((item) => item.id === paletteId) ?? PALETTES[0];
  const buttonRadius = button === "pill" ? 999 : button === "square" ? 2 : Math.max(4, radius - 4);
  const categories = ["All", "Ranks", "Keys"];

  return (
    <div className="qs-panel overflow-hidden">
      <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3">
        <p className="text-sm font-semibold text-white">Theme editor</p>
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/35">A few of its options</p>
      </div>
      <div className="grid gap-0 md:grid-cols-[15rem_1fr]">
        <div className="qs-ui flex flex-col gap-5 border-b border-white/[0.06] p-5 md:border-b-0 md:border-r">
          <Options
            label="Palette"
            value={paletteId}
            options={PALETTES}
            onChange={setPalette}
            render={(item) => (
              <>
                <span className="grid h-3.5 w-3.5 grid-cols-2 overflow-hidden rounded-full border border-white/25" aria-hidden="true">
                  {[item.bg, item.card, item.accent, item.accent2].map((color) => (
                    <span key={color} style={{ background: color }} />
                  ))}
                </span>
                {item.name}
              </>
            )}
          />
          <Options label="Cards" value={card} options={CARDS} onChange={setCard} />
          <Options label="Navigation" value={nav} options={NAVIGATION} onChange={setNav} />
          <Options label="Buttons" value={button} options={BUTTONS} onChange={setButton} />
          <label className="block">
            <span className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">
              Corners <span className="tabular-nums text-white/60">{radius}px</span>
            </span>
            <input type="range" min={0} max={24} value={radius} onChange={(event) => setRadius(Number(event.target.value))} className="mt-2 w-full" />
          </label>
        </div>

        <div
          className="relative min-h-[22rem] overflow-hidden p-5 transition-colors duration-500 sm:p-6"
          style={{ background: p.bg, color: p.fg }}
          aria-label="Store preview"
          role="img"
        >
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-36 transition-[background] duration-500" style={{ background: `radial-gradient(ellipse at 50% 0%, color-mix(in srgb, ${p.accent} 70%, transparent), transparent 70%)` }} />
          <div className="relative text-center">
            <Image src="/logo.png" width={36} height={36} alt="" className="mx-auto" />
            <p className="mt-2 text-lg font-black tracking-[-0.02em]">Blockhaven Network</p>
            <p className="text-xs font-medium" style={{ color: p.muted }}>
              Ranks, keys and cosmetics
            </p>
          </div>

          <div className={`relative mt-5 flex justify-center ${nav === "cards" ? "gap-2" : "gap-1.5"}`}>
            {categories.map((name, index) => {
              const on = index === 0;
              if (nav === "tabs")
                return (
                  <span key={name} className="px-2.5 pb-1.5 text-xs font-bold transition-all duration-500" style={{ borderBottom: `2px solid ${on ? p.accent2 : "transparent"}`, color: on ? p.fg : p.muted }}>
                    {name}
                  </span>
                );
              if (nav === "pills")
                return (
                  <span key={name} className="px-3 py-1 text-xs font-bold transition-all duration-500" style={{ borderRadius: 999, background: on ? p.accent : "transparent", color: on ? "#fff" : p.muted, border: `1px solid ${on ? p.accent : `color-mix(in srgb, ${p.fg} 15%, transparent)`}` }}>
                    {name}
                  </span>
                );
              return (
                <span key={name} className="flex w-20 flex-col items-center gap-1 px-2 py-2 text-[11px] font-bold transition-all duration-500" style={{ ...cardStyle(card, p, radius), outline: on ? `2px solid ${p.accent2}` : "none" }}>
                  <span className="h-4 w-4 rounded-sm" style={{ background: on ? p.accent2 : `color-mix(in srgb, ${p.fg} 25%, transparent)` }} />
                  {name}
                </span>
              );
            })}
          </div>

          <div className="relative mt-5 grid grid-cols-3 gap-2.5">
            {ITEMS.map((item) => (
              <div key={item.id} className="overflow-hidden" style={cardStyle(card, p, radius)}>
                <div className="relative aspect-[16/10]" style={{ background: `linear-gradient(160deg, color-mix(in srgb, ${p.accent} 25%, ${p.card}), ${p.card})` }}>
                  <Image src={DEMO_ART[item.id]} alt="" fill sizes="120px" className="object-contain" />
                </div>
                <div className="p-2">
                  <p className="truncate text-[11px] font-extrabold">{item.name}</p>
                  <p className="text-[10px] font-semibold" style={{ color: p.accent2 }}>
                    {item.price}
                  </p>
                  <span className="mt-1.5 block py-1 text-center text-[10px] font-bold text-white transition-all duration-500" style={{ background: p.accent, borderRadius: buttonRadius }}>
                    Add to cart
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
