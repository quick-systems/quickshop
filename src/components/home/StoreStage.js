"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faChevronLeft, faChevronRight, faDesktop, faExpand, faMobileScreenButton } from "@fortawesome/free-solid-svg-icons";

import { focusRing } from "@/components/dash/ui";
import { fill } from "@/content/home/copy";
import { useMedia, useReducedMotion, useScrollRow, useSize } from "@/components/home/hooks";
import { ghostCta, primaryCta } from "@/components/home/parts";
import { StoreFrame, StoreViewer } from "@/components/home/StoreFrame";
import { DESKTOP, PHONE, scrollStore, showcasePath, storeBusy, storeScrollMax } from "@/components/home/store-frame";
import SelectMenu from "@/components/ui/SelectMenu";
import { SHOWCASE_LOCALES } from "@/lib/showcase-locales";

// Share of the pinned scroll spent bringing the store up; the rest scrolls through it.
const INTRO = 0.2;
const BEZEL = 10;
const LANGUAGES = SHOWCASE_LOCALES.map(({ code, label }) => ({ value: code, label, lang: code }));

export function PaletteDot({ palette, active, onClick, label, size = "h-6 w-6" }) {
  const s = palette.swatch ?? {};
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      title={palette.name}
      className={`relative shrink-0 cursor-pointer rounded-full p-[3px] transition-transform duration-300 before:absolute before:-inset-1.5 before:rounded-full before:content-[''] hover:scale-110 ${active ? "ring-2 ring-white/80" : "ring-1 ring-white/15"} ${focusRing}`}
    >
      <span
        className={`block ${size} rounded-full`}
        style={{ background: `conic-gradient(from 200deg, ${s.bg ?? "#111"} 0 50%, ${s.accent ?? "#a855f7"} 50% 80%, ${s.accent2 ?? s.accent ?? "#7c3aed"} 80%)` }}
      />
    </button>
  );
}

function ThemeChip({ theme, active, onClick, proLabel }) {
  const s = theme.palettes[0]?.swatch ?? {};
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      data-active={active}
      className={`qs-chip relative inline-flex h-10 shrink-0 cursor-pointer select-none items-center gap-2 rounded-full pl-2 pr-4 text-sm font-semibold transition-colors duration-300 ${
        active ? "bg-white text-black" : "text-white/65 hover:bg-white/[0.07] hover:text-white"
      } ${focusRing}`}
    >
      <span className="h-6 w-6 rounded-full ring-1 ring-black/10" style={{ background: `linear-gradient(135deg, ${s.accent ?? "#a855f7"}, ${s.bg ?? "#111"})` }} aria-hidden="true" />
      {theme.name}
      {theme.proOnly && <span className={`rounded px-1 font-mono text-[10px] font-bold uppercase tracking-wider ${active ? "bg-black/10 text-black/60" : "bg-purple-400/15 text-purple-200"}`}>{proLabel}</span>}
    </button>
  );
}

/** Where the iframe sits inside the window for the chosen device. */
function layoutFor(device, size, small) {
  if (!size) return null;
  if (device === "phone") {
    const pad = small ? 0 : 20;
    const scale = Math.min((size.width - pad * 2 - BEZEL * 2) / PHONE.width, (size.height - pad * 2 - BEZEL * 2) / PHONE.height);
    const safe = Math.max(0.3, scale);
    return {
      device,
      scale: safe,
      width: PHONE.width,
      height: Math.round((size.height - pad * 2 - BEZEL * 2) / safe),
      box: { width: PHONE.width * safe + BEZEL * 2, height: size.height - pad * 2 },
    };
  }
  const width = size.width >= 1100 ? DESKTOP.width : 1280;
  const scale = size.width / width;
  return { device, scale, width, height: Math.round(size.height / scale), box: null };
}

export default function StoreStage({ themes, themeCount, locale: initialLocale, hero, t }) {
  const reduced = useReducedMotion();
  const small = useMedia("(max-width: 767px)");
  const coarse = useMedia("(pointer: coarse)");

  const [themeId, setThemeId] = useState(themes[0]?.id ?? null);
  const theme = themes.find((item) => item.id === themeId) ?? themes[0] ?? null;
  const [palettes, setPalettes] = useState({});
  const palette = (theme && palettes[theme.id]) ?? theme?.palettes[0]?.id ?? "default";
  const [chosenDevice, setDevice] = useState("desktop");
  const device = small ? "phone" : chosenDevice;
  const [locale, setLocale] = useState(initialLocale);
  const [viewer, setViewer] = useState(false);
  const src = theme ? showcasePath(locale, theme.id, palette) : null;

  // Each frame keeps the entrance it was born with: the first fades in, later ones open like a curtain. Deciding it
  // from the frame's position instead would restart the animation of the frame on screen when the next one is added.
  const [frames, setFrames] = useState(() => (src ? [{ id: 0, src, ready: false, enter: "qs-frame-fade" }] : []));
  const stores = useRef(new Map());
  const browse = useRef(0);

  const sectionRef = useRef(null);
  const stickyRef = useRef(null);
  const headRef = useRef(null);
  const windowRef = useRef(null);
  const viewportRef = useRef(null);
  const size = useSize(viewportRef);
  const layout = layoutFor(device, size, small);
  const pinned = !reduced;
  const interactive = !coarse;

  const show = (nextTheme, nextPalette, nextLocale) => {
    const next = showcasePath(nextLocale, nextTheme.id, nextPalette);
    if (!next) return;
    setFrames((list) =>
      list.at(-1)?.src === next
        ? list
        : [...list.filter((frame) => frame.ready).slice(-1), { id: (list.at(-1)?.id ?? 0) + 1, src: next, ready: false, enter: list.some((frame) => frame.ready) ? "qs-frame-reveal" : "qs-frame-fade" }],
    );
  };

  const pickTheme = (next) => {
    if (next.id === theme?.id) return;
    setThemeId(next.id);
    show(next, palettes[next.id] ?? next.palettes[0]?.id ?? "default", locale);
  };
  const pickPalette = (id) => {
    if (!theme || id === palette) return;
    setPalettes((current) => ({ ...current, [theme.id]: id }));
    show(theme, id, locale);
  };
  const pickLocale = (code) => {
    if (!theme || code === locale) return;
    setLocale(code);
    show(theme, palette, code);
  };

  // When the site's language changes, the demo store follows it.
  const [siteLocale, setSiteLocale] = useState(initialLocale);
  if (siteLocale !== initialLocale) {
    setSiteLocale(initialLocale);
    if (theme && initialLocale !== locale) {
      setLocale(initialLocale);
      show(theme, palette, initialLocale);
    }
  }

  const sync = useCallback(
    (store) => {
      if (!pinned || storeBusy(store)) return;
      scrollStore(store, browse.current * storeScrollMax(store));
    },
    [pinned],
  );

  const onStore = (id) => (store) => {
    if (!store) return;
    stores.current.set(id, store);
    sync(store);
    setFrames((list) => list.map((frame) => (frame.id === id ? { ...frame, ready: true } : frame)));
    window.setTimeout(() => {
      setFrames((list) => {
        const kept = list.filter((frame) => frame.id >= id);
        for (const key of stores.current.keys()) if (!kept.some((frame) => frame.id === key)) stores.current.delete(key);
        return kept;
      });
    }, 900);
  };

  // Scroll: bring the window up, then scroll the store with the page.
  useEffect(() => {
    const sticky = stickyRef.current;
    if (!pinned) {
      sticky?.style.setProperty("--q", "1");
      return undefined;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const section = sectionRef.current;
      if (!section || !sticky) return;
      const rect = section.getBoundingClientRect();
      const span = Math.max(1, rect.height - window.innerHeight);
      const p = Math.min(1, Math.max(0, -rect.top / span));
      const q = Math.min(1, p / INTRO);
      browse.current = Math.min(1, Math.max(0, (p - INTRO - 0.02) / (1 - INTRO - 0.08)));
      sticky.style.setProperty("--q", q.toFixed(4));
      sticky.dataset.intro = q > 0.55 ? "done" : "start";
      for (const store of stores.current.values()) sync(store);
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [pinned, sync]);

  // How far the window starts below its resting place: just under the headline.
  useEffect(() => {
    const measure = () => {
      const sticky = stickyRef.current;
      const head = headRef.current;
      const win = windowRef.current;
      if (!sticky || !head || !win) return;
      const drop = Math.max(0, head.offsetTop + head.offsetHeight + (small ? 28 : 40) - win.offsetTop);
      sticky.style.setProperty("--drop", `${Math.round(drop)}px`);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [small, pinned]);

  // On touch screens the store opens full screen; elsewhere the page scrolls to where the store is up.
  const tryStore = () => {
    if (coarse) {
      setViewer(true);
      return;
    }
    const section = sectionRef.current;
    if (!section) return;
    if (!pinned) {
      windowRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const span = section.offsetHeight - window.innerHeight;
    window.scrollTo({ top: section.offsetTop + span * (INTRO + 0.02), behavior: "smooth" });
  };

  const poster = device === "phone" ? theme?.shots.mobile ?? theme?.shots.hero : theme?.shots.hero;
  const ready = frames.some((frame) => frame.ready);
  const label = theme ? `${theme.name} · ${t.label}` : t.label;

  return (
    <section
      id="store"
      ref={sectionRef}
      aria-labelledby="hero-title"
      className={`relative scroll-mt-0 ${pinned ? (small ? "h-[250svh]" : "h-[290vh]") : ""}`}
    >
      <div
        ref={stickyRef}
        data-intro="start"
        className={`qs-stage ${pinned ? "sticky top-0 h-[100svh] overflow-hidden" : "relative pb-16 pt-28"}`}
        style={{ "--q": pinned ? 0 : 1 }}
      >
        <div className="qs-stage-light" aria-hidden="true" />

        <div ref={headRef} className={`qs-stage-head relative z-10 mx-auto flex max-w-4xl flex-col items-center px-5 text-center ${pinned ? "pt-[13svh] sm:pt-[15svh]" : ""}`}>
          <h1 id="hero-title" className="text-[2.6rem] font-semibold leading-[1.02] tracking-[-0.045em] text-white sm:text-6xl lg:text-[5.2rem]">
            <span className="qs-enter block" style={{ "--d": "80ms" }}>{hero.title[0]}</span>{" "}
            <span className="qs-enter qs-sheen block" style={{ "--d": "180ms" }}>{hero.title[1]}</span>
          </h1>
          <p className="qs-enter mt-5 max-w-2xl text-pretty text-base font-medium leading-relaxed text-white/55 sm:text-lg" style={{ "--d": "280ms" }}>
            {hero.sub}
          </p>
          <div className="qs-enter mt-7 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row" style={{ "--d": "380ms" }}>
            <Link href="/app/new" className={`${primaryCta} w-full sm:w-auto`}>
              {hero.primary}
              <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
            </Link>
            <button type="button" onClick={tryStore} className={`${ghostCta} w-full cursor-pointer sm:w-auto`}>
              {hero.secondary}
            </button>
          </div>
        </div>

        <div
          ref={windowRef}
          id="store-window"
          className={`qs-stage-window z-20 ${pinned ? "absolute inset-x-3 top-[72px] sm:inset-x-6 lg:inset-x-10" : "relative mx-auto mt-14 h-[78svh] max-w-[1400px] px-3 sm:px-6"} ${
            pinned ? (small ? "bottom-[132px]" : "bottom-[92px]") : ""
          }`}
        >
          <div className={`relative flex h-full flex-col overflow-hidden ${small ? "" : "qs-stage-glass rounded-2xl"}`}>
            {!small && (
              <div className="flex h-10 shrink-0 items-center gap-3 border-b border-white/[0.07] bg-[#0c0c10]/90 px-4">
                <span className="flex gap-1.5" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                  <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                  <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                </span>
                <p className="mx-auto flex min-w-0 items-center gap-2 truncate rounded-md bg-white/[0.04] px-3 py-1 font-mono text-[11px] text-white/45">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </p>
                <p className="hidden items-center gap-2 text-[11px] font-medium text-white/35 lg:flex">{t.hint}</p>
              </div>
            )}
            <div ref={viewportRef} className={`relative min-h-0 flex-1 overflow-hidden ${device === "phone" ? "flex items-center justify-center" : ""}`}>
              {device === "phone" && poster?.url && !small && (
                <Image src={theme.shots.hero?.url ?? poster.url} alt="" fill sizes="40vw" className="scale-110 object-cover opacity-25 blur-2xl" aria-hidden="true" />
              )}
              {layout && (
                <div
                  className={`relative overflow-hidden ${device === "phone" ? "qs-phone" : "h-full w-full"}`}
                  style={device === "phone" ? { width: layout.box.width, height: layout.box.height, padding: BEZEL } : undefined}
                >
                  <div className={`relative h-full w-full overflow-hidden ${device === "phone" ? "rounded-[24px]" : ""}`}>
                    {poster?.url && (
                      <Image
                        src={poster.url}
                        alt=""
                        fill
                        priority
                        sizes={device === "phone" ? "390px" : "(max-width: 1100px) 100vw, 1400px"}
                        className={`object-cover object-top transition-opacity duration-700 ${ready ? "opacity-0" : "opacity-100"}`}
                      />
                    )}
                    {frames.map((frame) => (
                      <div
                        key={frame.id}
                        className={`absolute inset-0 ${frame.ready ? frame.enter : "invisible"}`}
                      >
                        <StoreFrame
                          src={frame.src}
                          title={label}
                          width={layout.width}
                          height={layout.height}
                          scale={layout.scale}
                          interactive={interactive}
                          forwardWheel={pinned}
                          onStore={onStore(frame.id)}
                        />
                      </div>
                    ))}
                    {!ready && (
                      <p className="absolute inset-x-0 bottom-5 flex justify-center" aria-live="polite">
                        <span className="flex items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white/70 backdrop-blur">
                          <span className="qs-spinner" aria-hidden="true" />
                          {t.loading}
                        </span>
                      </p>
                    )}
                    {frames.some((frame) => !frame.ready) && ready && <span className="qs-frame-loading" aria-hidden="true" />}
                  </div>
                </div>
              )}
              {coarse && (
                <button
                  type="button"
                  onClick={() => setViewer(true)}
                  className={`absolute bottom-4 left-1/2 z-10 inline-flex h-11 -translate-x-1/2 cursor-pointer items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-black shadow-[0_12px_40px_-10px_rgba(0,0,0,0.8)] ${focusRing}`}
                >
                  <FontAwesomeIcon icon={faExpand} className="text-xs" aria-hidden="true" />
                  {t.open}
                </button>
              )}
            </div>
          </div>
        </div>

        <Dock
          themes={themes}
          theme={theme}
          palette={palette}
          device={device}
          locale={locale}
          small={small}
          pinned={pinned}
          themeCount={themeCount}
          t={t}
          onTheme={pickTheme}
          onPalette={pickPalette}
          onDevice={setDevice}
          onLocale={pickLocale}
        />
      </div>

      <p className={`px-5 text-center text-xs font-medium text-white/30 ${pinned ? "sr-only" : "mt-4"}`}>{t.caption}</p>

      <StoreViewer
        open={viewer}
        onClose={() => setViewer(false)}
        src={src}
        title={label}
        closeLabel={t.close}
        newTabLabel={t.newTab}
      />
    </section>
  );
}

// Only for the mouse: with the keyboard, focus already brings a theme into view, and touch screens swipe.
function RowArrow({ icon, disabled, onClick }) {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden="true"
      disabled={disabled}
      onClick={onClick}
      className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/[0.08] hover:text-white disabled:cursor-default disabled:bg-transparent disabled:text-white/20 [@media(pointer:coarse)]:hidden"
    >
      <FontAwesomeIcon icon={icon} className="text-xs" aria-hidden="true" />
    </button>
  );
}

function Dock({ themes, theme, palette, device, locale, small, pinned, themeCount, t, onTheme, onPalette, onDevice, onLocale }) {
  const rowRef = useRef(null);
  const row = useScrollRow(rowRef, theme?.id);
  return (
    <div
      className={`qs-dock z-30 ${pinned ? "absolute inset-x-0 bottom-0" : "relative mt-4"} flex flex-col items-center justify-center gap-2 px-3 sm:px-6 lg:px-10 ${small ? "h-[132px]" : "h-[92px]"}`}
    >
      <div className="qs-dock-bar flex max-w-full items-center gap-1 rounded-full p-1.5">
        {row.overflows && <RowArrow icon={faChevronLeft} disabled={!row.before} onClick={() => row.step(-1)} />}
        <div
          ref={rowRef}
          {...row.handlers}
          role="group"
          aria-label={t.theme}
          data-before={row.before}
          data-after={row.after}
          className="qs-dock-row relative flex min-w-0 items-center gap-1 overflow-x-auto rounded-full"
        >
          {themes.map((item) => (
            <ThemeChip key={item.id} theme={item} active={item.id === theme?.id} onClick={() => onTheme(item)} proLabel={t.pro} />
          ))}
          <a href="#themes" className={`inline-flex h-10 shrink-0 select-none items-center whitespace-nowrap rounded-full px-3.5 text-[13px] font-semibold text-purple-200/80 hover:text-white ${focusRing}`}>
            {fill(t.allThemes, { count: themeCount })}
          </a>
        </div>
        {row.overflows && <RowArrow icon={faChevronRight} disabled={!row.after} onClick={() => row.step(1)} />}
        {!small && <DockControls theme={theme} palette={palette} device={device} locale={locale} t={t} onPalette={onPalette} onDevice={onDevice} onLocale={onLocale} />}
      </div>
      {small && (
        <div className="qs-dock-bar flex items-center gap-1 rounded-full p-1">
          <DockControls theme={theme} palette={palette} device={device} locale={locale} t={t} onPalette={onPalette} onDevice={onDevice} onLocale={onLocale} hideDevice />
        </div>
      )}
    </div>
  );
}

function DockControls({ theme, palette, device, locale, t, onPalette, onDevice, onLocale, hideDevice = false }) {
  return (
    <>
      {theme && theme.palettes.length > 1 && (
        <div role="group" aria-label={t.palette} className="flex shrink-0 items-center gap-1 border-l border-white/10 pl-2 pr-1">
          {theme.palettes.map((item) => (
            <PaletteDot key={item.id} palette={item} active={item.id === palette} onClick={() => onPalette(item.id)} label={`${t.palette}: ${item.name}`} size="h-5 w-5" />
          ))}
        </div>
      )}
      {!hideDevice && (
        <div role="group" aria-label={t.device} className="flex shrink-0 items-center gap-0.5 border-l border-white/10 pl-1.5">
          {[
            { id: "desktop", icon: faDesktop, label: t.desktop },
            { id: "phone", icon: faMobileScreenButton, label: t.phone },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onDevice(item.id)}
              aria-pressed={device === item.id}
              aria-label={item.label}
              title={item.label}
              className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-colors ${device === item.id ? "bg-white/[0.12] text-white" : "text-white/45 hover:text-white"} ${focusRing}`}
            >
              <FontAwesomeIcon icon={item.icon} className="text-[13px]" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
      <SelectMenu
        value={locale}
        options={LANGUAGES}
        onChange={onLocale}
        label={t.language}
        placement="top"
        align="right"
        rootClassName="flex shrink-0 items-center border-l border-white/10 pl-1.5"
        className={`h-9 whitespace-nowrap rounded-full px-3 text-[13px] font-semibold text-white/75 transition-colors hover:text-white ${focusRing}`}
      />
    </>
  );
}
