"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faArrowsRotate, faDesktop, faLock, faMobileScreen, faUpload } from "@fortawesome/free-solid-svg-icons";

import { focusRing } from "@/components/dash/ui";
import { useMedia, useNear, useSize } from "@/components/home/hooks";
import { PaletteDot } from "@/components/home/StoreStage";
import { StoreFrame } from "@/components/home/StoreFrame";
import { PHONE, showcasePath } from "@/components/home/store-frame";

const VIRTUAL = 1280;
const DEFAULT_THEME = "aurora";
const SHOP_PATH = "/shop/shop_5e1c9a2b7d40f3a8";
const DOMAIN = /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

// Example logos drawn here, so nothing is fetched or uploaded.
const svg = (body) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${body}</svg>`)}`;
const LOGOS = [
  { id: "default", src: "/logo.png" },
  {
    id: "mark",
    src: svg('<rect width="64" height="64" rx="16" fill="#7c3aed"/><text x="32" y="43" font-family="Arial,Helvetica,sans-serif" font-size="30" font-weight="800" fill="#fff" text-anchor="middle">BH</text>'),
  },
  {
    id: "emerald",
    src: svg('<circle cx="32" cy="32" r="32" fill="#064e3b"/><path d="M32 10 50 26 32 54 14 26Z" fill="#34d399"/><path d="M32 10 40 26 32 54 24 26Z" fill="#6ee7b7"/>'),
  },
  {
    id: "pixel",
    src: svg(
      '<rect width="64" height="64" fill="#4ade80"/><rect x="12" y="16" width="12" height="12" fill="#052e16"/><rect x="40" y="16" width="12" height="12" fill="#052e16"/><rect x="24" y="30" width="16" height="10" fill="#052e16"/><rect x="18" y="36" width="10" height="16" fill="#052e16"/><rect x="36" y="36" width="10" height="16" fill="#052e16"/>',
    ),
  },
  {
    id: "shield",
    src: svg(
      '<path d="M32 4 56 12v18c0 15-10 26-24 30C18 56 8 45 8 30V12Z" fill="#f59e0b"/><path d="M32 12 48 17v13c0 10-7 18-16 21-9-3-16-11-16-21V17Z" fill="#78350f"/><text x="32" y="40" font-family="Arial,Helvetica,sans-serif" font-size="18" font-weight="800" fill="#fde68a" text-anchor="middle">B</text>',
    ),
  },
];

const ACCENTS = ["#a855f7", "#22c55e", "#f97316", "#06b6d4", "#f43f5e", "#eab308"];
const EDITOR = {
  cards: { attr: "data-cards", values: ["solid", "glass", "outline", "flat"] },
  buttons: { attr: "data-button-shape", values: ["rounded", "pill", "square"] },
  header: {
    attr: "data-hero",
    values: ["gradient", "banner", "minimal", "poster"],
  },
  columns: { attr: "data-cols", values: ["2", "3", "4"] },
};

function readableOn(hex) {
  const value = Number.parseInt(hex.slice(1), 16);
  const [r, g, b] = [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? "#0a0a0a" : "#ffffff";
}

/** Writes the settings into the demo store's document. Only what the visitor touched. */
function applyTo(store, settings, touched) {
  if (!store) return;
  const { doc, root } = store;
  const text = (selector, value) => {
    for (const node of doc.querySelectorAll(selector)) if (node.textContent !== value) node.textContent = value;
  };
  try {
    if (touched.has("name")) text(".qs-title, .qs-footer-brand", settings.name);
    if (touched.has("announcement")) text(".qs-motd-title", settings.announcement);
    if (touched.has("address")) text(".qs-ip-addr", settings.address);
    if (touched.has("logo")) for (const logo of doc.querySelectorAll(".qs-logo")) logo.setAttribute("src", settings.logo);
    for (const [key, option] of Object.entries(EDITOR)) if (touched.has(key)) root.setAttribute(option.attr, settings[key]);
    if (touched.has("radius")) root.style.setProperty("--qs-radius", `${settings.radius}px`);
    if (touched.has("accent")) {
      root.style.setProperty("--qs-accent", settings.accent);
      root.style.setProperty("--qs-accent-2", `color-mix(in srgb, ${settings.accent} 72%, #ffffff)`);
      root.style.setProperty("--qs-accent-fg", readableOn(settings.accent));
    }
  } catch {
    // The frame is between documents.
  }
}

// Settings whose change the store eases into, as it would in the real editor: colors, corners and surfaces.
const EASED = new Set(["accent", "radius", "cards", "buttons", "header"]);
const EASE_STYLE =
  ".qs-store,.qs-store *,.qs-store *::before,.qs-store *::after{transition:background-color .45s ease,color .45s ease,border-color .45s ease,border-radius .45s ease,box-shadow .45s ease,fill .45s ease!important}";
const easing = new WeakMap();

/** Lets the next restyle of the demo store ease in for a moment, unless the visitor asked for less motion. */
function easeNextChange(store) {
  if (!store || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try {
    const { doc } = store;
    let style = doc.getElementById("qs-demo-ease");
    if (!style) {
      style = doc.createElement("style");
      style.id = "qs-demo-ease";
      style.textContent = EASE_STYLE;
      doc.head.appendChild(style);
    }
    window.clearTimeout(easing.get(doc));
    easing.set(doc, window.setTimeout(() => style.remove(), 650));
  } catch {
    // The frame is between documents.
  }
}

/** Brings what just changed into view inside the demo store. */
function focusOn(store, key) {
  if (!store) return;
  const products = ["cards", "buttons", "columns", "radius", "accent"].includes(key);
  try {
    const target = products ? store.doc.querySelector(".qs-section-products") : null;
    const top = target ? Math.max(0, target.getBoundingClientRect().top + store.win.scrollY - 40) : 0;
    store.win.scrollTo({ top, behavior: "smooth" });
  } catch {
    // Ignore.
  }
}

/** A labelled control. With htmlFor the label names that input; otherwise it heads a group. */
function Field({ label, children, hint, htmlFor }) {
  const Label = htmlFor ? "label" : "p";
  return (
    <div className="grid gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <Label htmlFor={htmlFor} className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-white/40">
          {label}
        </Label>
        {hint && <span className="text-[11px] font-semibold text-purple-200/70">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

const input = `h-10 w-full rounded-lg border border-white/10 bg-white/[0.04] px-3 text-sm font-medium text-white placeholder:text-white/25 transition-colors focus:border-purple-400/60 focus:bg-white/[0.06] ${focusRing}`;

function Options({ value, values, labels, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {values.map((item) => (
        <button
          key={item}
          type="button"
          aria-pressed={value === item}
          onClick={() => onChange(item)}
          className={`h-9 cursor-pointer rounded-lg px-3 text-[13px] font-semibold transition-colors duration-200 ${
            value === item ? "bg-white text-black" : "bg-white/[0.04] text-white/60 ring-1 ring-white/10 hover:text-white"
          } ${focusRing}`}
        >
          {labels?.[item] ?? item}
        </button>
      ))}
    </div>
  );
}

export default function Studio({ themes, locale, siteHost, t }) {
  const sectionRef = useRef(null);
  const tabsId = useId();
  const near = useNear(sectionRef, { margin: "600px", once: true });
  const coarse = useMedia("(pointer: coarse)");
  const small = useMedia("(max-width: 767px)");
  const viewportRef = useRef(null);
  const size = useSize(viewportRef);

  const initialTheme = themes.find((theme) => theme.id === DEFAULT_THEME) ?? themes[0];
  const [themeId, setThemeId] = useState(initialTheme?.id);
  const theme = themes.find((item) => item.id === themeId) ?? initialTheme;
  const [palette, setPalette] = useState(initialTheme?.palettes[0]?.id ?? "default");
  const [tab, setTab] = useState("store");
  const [settings, setSettings] = useState(() => ({
    name: t.defaults.name,
    announcement: t.defaults.announcement,
    address: t.defaults.address,
    logo: LOGOS[0].src,
    accent: ACCENTS[0],
    cards: "solid",
    buttons: "rounded",
    header: "gradient",
    columns: "3",
    radius: 14,
    domainOn: false,
    domain: "store.yourserver.net",
  }));
  const [touched, setTouched] = useState(() => new Set());
  const [frameKey, setFrameKey] = useState(0);
  // The preview device: the visitor's pick, otherwise the phone on small screens.
  const [device, setDevice] = useState(null);
  const store = useRef(null);
  const lastFocus = useRef({ key: null, timer: 0 });
  const src = theme ? showcasePath(locale, theme.id, palette) : null;
  const frameId = `${src}-${frameKey}`;
  // The store on screen stays until the next one has loaded, so a new theme or palette never opens on an empty window.
  const [shown, setShown] = useState(null);
  const [loadedId, setLoadedId] = useState(null);
  const latest = useRef({ settings, touched, frameId });
  useEffect(() => {
    latest.current = { settings, touched, frameId };
  });
  const frames = [shown && shown.id !== frameId ? shown : null, { id: frameId, src }].filter(Boolean);
  const onFrameStore = (frame) => (next) => {
    if (frame.id !== latest.current.frameId) return;
    store.current = next;
    applyTo(next, latest.current.settings, latest.current.touched);
    setLoadedId(frame.id);
    // Once the new store has faded in, the one under it can go.
    window.setTimeout(() => {
      if (latest.current.frameId === frame.id) setShown(frame);
    }, 750);
  };

  const phone = device ? device === "phone" : small;
  const virtualWidth = phone ? PHONE.width : VIRTUAL;
  const scale = size ? size.width / virtualWidth : 1;
  const virtualHeight = size ? Math.round(size.height / scale) : 800;

  const change = (key, value) => {
    const nextSettings = { ...settings, [key]: value };
    const nextTouched = new Set(touched).add(key);
    setSettings(nextSettings);
    setTouched(nextTouched);
    if (EASED.has(key)) easeNextChange(store.current);
    applyTo(store.current, nextSettings, nextTouched);
    // A color dragged in the picker or a name being typed changes many times a second: the store scrolls to the part
    // once, not again on every step, which would keep it jumping under the visitor's finger.
    if (lastFocus.current.key !== key) focusOn(store.current, key);
    window.clearTimeout(lastFocus.current.timer);
    lastFocus.current = { key, timer: window.setTimeout(() => (lastFocus.current.key = null), 1200) };
  };

  const reset = () => {
    setSettings((current) => ({
      ...current,
      name: t.defaults.name,
      announcement: t.defaults.announcement,
      address: t.defaults.address,
      logo: LOGOS[0].src,
      accent: ACCENTS[0],
      cards: "solid",
      buttons: "rounded",
      header: "gradient",
      columns: "3",
      radius: 14,
      domainOn: false,
    }));
    setTouched(new Set());
    setFrameKey((key) => key + 1);
  };

  const upload = (event) => {
    const file = event.target.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    change("logo", URL.createObjectURL(file));
  };

  const domainValid = DOMAIN.test(settings.domain);
  const address = settings.domainOn && domainValid ? settings.domain : `${siteHost}${SHOP_PATH}`;

  return (
    <div id="customize" ref={sectionRef} role="group" aria-labelledby="studio-title" className="relative mx-auto mt-16 max-w-6xl scroll-mt-20 px-3 sm:mt-20 sm:px-6">
      <div className="flex flex-col gap-1.5 px-2 sm:flex-row sm:items-end sm:justify-between sm:gap-6 sm:px-0" data-reveal="fade">
        <h3 id="studio-title" className="text-2xl font-semibold tracking-[-0.03em] text-white sm:text-[1.9rem]">
          {t.title}
        </h3>
        <p className="text-sm font-medium text-white/50 sm:text-[15px]">{t.sub}</p>
      </div>

      <div className="relative mt-6" data-reveal="rise">
        <div className="qs-studio flex flex-col overflow-clip rounded-[22px] lg:grid lg:h-[632px] lg:grid-cols-[22rem_minmax(0,1fr)]">
          <div className="order-2 flex min-h-0 flex-col border-white/[0.07] lg:order-1 lg:border-r">
            <div role="tablist" aria-label={t.label} className="flex gap-1 border-b border-white/[0.07] p-2">
              {["store", "editor"].map((id) => (
                <button
                  key={id}
                  id={`${tabsId}-${id}`}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  aria-controls={`${tabsId}-panel`}
                  tabIndex={tab === id ? 0 : -1}
                  onKeyDown={(event) => {
                    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                    const next = tab === "store" ? "editor" : "store";
                    setTab(next);
                    document.getElementById(`${tabsId}-${next}`)?.focus();
                  }}
                  onClick={() => setTab(id)}
                  className={`h-9 flex-1 cursor-pointer rounded-lg text-[13px] font-semibold transition-colors ${tab === id ? "bg-white/[0.08] text-white" : "text-white/45 hover:text-white"} ${focusRing}`}
                >
                  {t.tabs[id]}
                </button>
              ))}
            </div>

            <div id={`${tabsId}-panel`} role="tabpanel" aria-labelledby={`${tabsId}-${tab}`} className="grid flex-1 content-start gap-4 p-5 lg:min-h-0 lg:overflow-y-auto">
              {tab === "store" ? (
                <>
                  <Field label={t.theme} htmlFor={`${tabsId}-theme`}>
                    <select
                      id={`${tabsId}-theme`}
                      value={themeId}
                      onChange={(event) => {
                        const next = themes.find((item) => item.id === event.target.value);
                        if (!next) return;
                        setThemeId(next.id);
                        setPalette(next.palettes[0]?.id ?? "default");
                      }}
                      className={`${input} cursor-pointer`}
                    >
                      {themes.map((item) => (
                        <option key={item.id} value={item.id} className="bg-[#111]">
                          {item.name}
                          {item.proOnly ? " · Pro" : ""}
                        </option>
                      ))}
                    </select>
                    {theme && theme.palettes.length > 1 && (
                      <div role="group" aria-label={t.palette} className="flex gap-1.5">
                        {theme.palettes.map((item) => (
                          <PaletteDot key={item.id} palette={item} active={item.id === palette} onClick={() => setPalette(item.id)} label={`${t.palette}: ${item.name}`} size="h-5 w-5" />
                        ))}
                      </div>
                    )}
                  </Field>
                  <Field label={t.name} htmlFor={`${tabsId}-name`}>
                    <input id={`${tabsId}-name`} className={input} value={settings.name} maxLength={40} onChange={(event) => change("name", event.target.value)} />
                  </Field>
                  <Field label={t.logo}>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {LOGOS.map((logo) => (
                        <button
                          key={logo.id}
                          type="button"
                          onClick={() => change("logo", logo.src)}
                          aria-pressed={settings.logo === logo.src}
                          aria-label={`${t.logo} ${logo.id}`}
                          className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-white/[0.04] p-1.5 ring-1 transition ${settings.logo === logo.src ? "ring-white/70" : "ring-white/10 hover:ring-white/30"} ${focusRing}`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={logo.src} alt="" className="max-h-full max-w-full" />
                        </button>
                      ))}
                      <label className={`ml-1 inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-[13px] font-semibold text-white/60 ring-1 ring-white/10 hover:text-white focus-within:ring-purple-400/60`}>
                        <FontAwesomeIcon icon={faUpload} className="text-[11px]" aria-hidden="true" />
                        {t.upload}
                        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={upload} />
                      </label>
                    </div>
                  </Field>
                  <Field label={t.announcement} htmlFor={`${tabsId}-motd`}>
                    <input id={`${tabsId}-motd`} className={input} value={settings.announcement} maxLength={80} onChange={(event) => change("announcement", event.target.value)} />
                  </Field>
                  <Field label={t.address} htmlFor={`${tabsId}-address`}>
                    <input id={`${tabsId}-address`} className={`${input} font-mono`} value={settings.address} maxLength={60} onChange={(event) => change("address", event.target.value)} />
                  </Field>
                  <Field label={t.domain} hint={t.domainNote}>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={settings.domainOn}
                        aria-label={t.domain}
                        onClick={() =>
                          setSettings((current) => ({
                            ...current,
                            domainOn: !current.domainOn,
                          }))
                        }
                        className={`relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${settings.domainOn ? "bg-emerald-500" : "bg-white/15"} ${focusRing}`}
                      >
                        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-300 ${settings.domainOn ? "translate-x-5" : "translate-x-0.5"}`} />
                      </button>
                      <input
                        className={`${input} font-mono ${settings.domainOn ? "" : "opacity-40"}`}
                        value={settings.domain}
                        disabled={!settings.domainOn}
                        aria-invalid={settings.domainOn && !domainValid}
                        maxLength={80}
                        onChange={(event) =>
                          setSettings((current) => ({
                            ...current,
                            domain: event.target.value.trim().toLowerCase(),
                          }))
                        }
                        aria-label={t.domain}
                      />
                    </div>
                  </Field>
                </>
              ) : (
                <>
                  <Field label={t.accent}>
                    <div className="flex flex-wrap items-center gap-2">
                      {ACCENTS.map((color) => (
                        <button
                          key={color}
                          type="button"
                          onClick={() => change("accent", color)}
                          aria-pressed={touched.has("accent") && settings.accent === color}
                          aria-label={color}
                          className={`h-8 w-8 cursor-pointer rounded-full ring-offset-2 ring-offset-[#0b0b0f] transition ${touched.has("accent") && settings.accent === color ? "ring-2 ring-white" : "hover:scale-110"} ${focusRing}`}
                          style={{ background: color }}
                        />
                      ))}
                      <label
                        className="relative h-8 w-8 cursor-pointer overflow-hidden rounded-full ring-1 ring-white/20"
                        style={{
                          background: "conic-gradient(#f43f5e,#eab308,#22c55e,#06b6d4,#a855f7,#f43f5e)",
                        }}
                      >
                        <span className="sr-only">{t.accent}</span>
                        <input type="color" value={settings.accent} onChange={(event) => change("accent", event.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
                      </label>
                    </div>
                  </Field>
                  <Field label={t.cards}>
                    <Options label={t.cards} value={touched.has("cards") ? settings.cards : null} values={EDITOR.cards.values} labels={t.options} onChange={(value) => change("cards", value)} />
                  </Field>
                  <Field label={t.buttons}>
                    <Options label={t.buttons} value={touched.has("buttons") ? settings.buttons : null} values={EDITOR.buttons.values} labels={t.options} onChange={(value) => change("buttons", value)} />
                  </Field>
                  <Field label={t.header}>
                    <Options label={t.header} value={touched.has("header") ? settings.header : null} values={EDITOR.header.values} labels={t.options} onChange={(value) => change("header", value)} />
                  </Field>
                  <Field label={t.columns}>
                    <Options label={t.columns} value={touched.has("columns") ? settings.columns : null} values={EDITOR.columns.values} onChange={(value) => change("columns", value)} />
                  </Field>
                  <p className="text-[13px] font-medium leading-relaxed text-white/45">{t.editorNote}</p>
                  <Link href="/docs#look" className={`inline-flex w-fit items-center gap-2 rounded text-sm font-semibold text-purple-300 hover:text-purple-200 ${focusRing}`}>
                    {t.editorLink}
                    <FontAwesomeIcon icon={faArrowRight} className="text-[11px]" aria-hidden="true" />
                  </Link>
                </>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-white/[0.07] px-5 py-3">
              <p className="text-[11px] font-medium text-white/35">{t.local}</p>
              <button
                type="button"
                onClick={reset}
                className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-white/55 hover:bg-white/[0.05] hover:text-white ${focusRing}`}
              >
                <FontAwesomeIcon icon={faArrowsRotate} className="text-[10px]" aria-hidden="true" />
                {t.reset}
              </button>
            </div>
          </div>

          {/* On narrow screens the preview stays pinned above the controls, so every change stays in sight. */}
          <div className="sticky top-0 z-10 order-1 flex min-h-0 flex-col border-b border-white/[0.07] bg-[#060608] lg:static lg:order-2 lg:border-b-0">
            <div className="flex h-11 shrink-0 items-center gap-3 border-b border-white/[0.07] px-3 sm:px-4">
              <span className="hidden gap-1.5 sm:flex" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
              </span>
              <p className="mx-auto flex min-w-0 items-center gap-2 rounded-md bg-white/[0.05] px-3 py-1 font-mono text-[11px] text-white/60" aria-live="polite">
                <FontAwesomeIcon icon={faLock} className={`text-[9px] ${settings.domainOn && domainValid ? "text-emerald-400" : "text-white/35"}`} aria-hidden="true" />
                <span className="truncate">{address}</span>
                {settings.domainOn && domainValid && <span className="rounded bg-purple-500/20 px-1 text-[10px] font-bold uppercase text-purple-200">Pro</span>}
              </p>
              <div role="group" aria-label={t.device} className="flex shrink-0 gap-0.5 rounded-lg bg-white/[0.04] p-0.5">
                {[
                  ["desktop", faDesktop, t.desktop],
                  ["phone", faMobileScreen, t.phone],
                ].map(([id, icon, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDevice(id)}
                    aria-pressed={(phone ? "phone" : "desktop") === id}
                    aria-label={label}
                    title={label}
                    className={`flex h-7 w-8 cursor-pointer items-center justify-center rounded-md text-[11px] transition-colors ${(phone ? "phone" : "desktop") === id ? "bg-white text-black" : "text-white/50 hover:text-white"} ${focusRing}`}
                  >
                    <FontAwesomeIcon icon={icon} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
            <div className={`relative flex h-[42svh] min-h-[260px] justify-center overflow-hidden sm:h-[460px] lg:h-auto lg:min-h-0 lg:flex-1 ${phone && !small ? "py-4" : ""}`}>
              <div ref={viewportRef} className={`relative h-full ${phone && !small ? "w-[min(100%,360px)] overflow-hidden rounded-[22px] ring-1 ring-white/15" : "w-full"}`}>
                {near &&
                  src &&
                  size &&
                  frames.map((frame) => {
                    const current = frame.id === frameId;
                    return (
                      <StoreFrame
                        key={frame.id}
                        src={frame.src}
                        title={`${theme.name} · ${t.label}`}
                        width={virtualWidth}
                        height={virtualHeight}
                        scale={scale}
                        interactive={!coarse && current}
                        onStore={onFrameStore(frame)}
                        className={current && loadedId !== frame.id ? "invisible" : "qs-frame-fade"}
                      />
                    );
                  })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
