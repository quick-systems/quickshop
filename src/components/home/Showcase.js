"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPause, faPlay } from "@fortawesome/free-solid-svg-icons";

import { focusRing } from "@/components/dash/ui";
import { fill, plural } from "@/content/home/copy";
import { useDocumentHidden, useNear, useReducedMotion } from "@/components/home/hooks";
import { PaletteDot } from "@/components/home/StoreStage";
import { StoreViewer } from "@/components/home/StoreFrame";
import { showcasePath } from "@/components/home/store-frame";
import { SectionHead } from "@/components/home/parts";

const ADVANCE_MS = 5200;

function Shot({ shot, alt, sizes, priority = false, className = "" }) {
  if (!shot?.url) return <span className={`block bg-white/[0.04] ${className}`} />;
  return <Image src={shot.url} alt={alt} fill sizes={sizes} priority={priority} className={`object-cover object-top ${className}`} />;
}

/** Real preview screenshots of one theme: the store, its catalog, the cart and the phone view. */
function Composition({ theme, palette, label }) {
  const hero = theme.covers[palette] ? { url: theme.covers[palette] } : theme.shots.hero;
  return (
    <div key={`${theme.id}-${palette}`} className="qs-fan relative mx-auto aspect-[16/10] w-full max-w-[64rem]" role="img" aria-label={label}>
      <div className="qs-fan-card qs-fan-left absolute left-[-6%] top-[9%] hidden aspect-[16/10] w-[52%] overflow-hidden rounded-xl md:block">
        <Shot shot={theme.shots.catalog} alt="" sizes="520px" />
      </div>
      <div className="qs-fan-card qs-fan-right absolute right-[-6%] top-[9%] hidden aspect-[16/10] w-[52%] overflow-hidden rounded-xl md:block">
        <Shot shot={theme.shots.checkout} alt="" sizes="520px" />
      </div>
      <div className="qs-fan-card qs-fan-main absolute inset-x-[6%] top-0 aspect-[16/10] overflow-hidden rounded-2xl md:inset-x-[13%]">
        <Shot shot={hero} alt="" sizes="(max-width: 768px) 90vw, 760px" />
      </div>
      {theme.shots.mobile?.url && (
        <div className="qs-fan-card qs-fan-phone absolute bottom-[-10%] right-[2%] aspect-[390/844] w-[24%] overflow-hidden rounded-[22px] p-[5px] md:right-[9%] md:w-[15%]">
          <div className="relative h-full w-full overflow-hidden rounded-[17px]">
            <Shot shot={theme.shots.mobile} alt="" sizes="200px" />
          </div>
        </div>
      )}
    </div>
  );
}

export default function Showcase({ themes, themeCount, locale, t, stage }) {
  const reduced = useReducedMotion();
  const sectionRef = useRef(null);
  const visible = useNear(sectionRef, { margin: "-20% 0px -20% 0px" });
  const [index, setIndex] = useState(0);
  const [palettes, setPalettes] = useState({});
  // Stopped by the visitor (a pick, a palette or the pause button) until they press play;
  // held while a mouse rests on the picture or the keyboard is inside the section.
  const [stopped, setStopped] = useState(false);
  const [hover, setHover] = useState(false);
  const [focused, setFocused] = useState(false);
  const [viewer, setViewer] = useState(false);
  const hidden = useDocumentHidden();
  const theme = themes[index] ?? themes[0];
  const palette = palettes[theme?.id] ?? theme?.palettes[0]?.id ?? "default";
  const auto = visible && !stopped && !hover && !focused && !hidden && !reduced && !viewer;
  const rail = useRef(null);

  useEffect(() => {
    if (!auto) return undefined;
    const timer = window.setTimeout(() => setIndex((current) => (current + 1) % themes.length), ADVANCE_MS);
    return () => window.clearTimeout(timer);
  }, [auto, index, themes.length]);

  // Keep the active thumbnail in view, without moving the page.
  useEffect(() => {
    const strip = rail.current;
    const item = strip?.children[index];
    if (!strip || !item) return;
    const left = item.offsetLeft - strip.clientWidth / 2 + item.clientWidth / 2;
    strip.scrollTo({ left, behavior: reduced ? "auto" : "smooth" });
  }, [index, reduced]);

  if (!theme) return null;

  const pick = (next) => {
    setIndex(next);
    setStopped(true);
  };
  const onMouse = (value) => (event) => {
    if (event.pointerType === "mouse") setHover(value);
  };

  return (
    <section
      id="themes"
      ref={sectionRef}
      aria-labelledby="themes-title"
      className="relative scroll-mt-20 overflow-hidden py-28 sm:py-36"
      onFocus={(event) => {
        if (event.target.matches(":focus-visible")) setFocused(true);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      <div className="qs-showcase-light" aria-hidden="true" />
      <SectionHead
        id="themes-title"
        eyebrow={t.eyebrow}
        title={fill(t.title, {
          count: themeCount,
          themes: plural(themeCount, t.nouns),
        })}
        sub={t.sub}
      />

      <div className="relative mx-auto mt-20 max-w-7xl px-5 sm:mt-32 sm:px-6" onPointerEnter={onMouse(true)} onPointerLeave={onMouse(false)}>
        <p aria-hidden="true" className="qs-giant pointer-events-none absolute inset-x-0 -top-[3.5rem] select-none text-center sm:-top-[6.5rem]" key={theme.id}>
          {theme.name}
        </p>
        <Composition theme={theme} palette={palette} label={fill(t.shots, { name: theme.name })} />
      </div>

      <div className="relative mx-auto mt-20 flex max-w-5xl flex-col items-center gap-5 px-5 sm:mt-24 sm:flex-row sm:justify-between sm:px-6">
        <div className="text-center sm:text-left">
          <p className="flex items-center justify-center gap-2 text-2xl font-semibold tracking-[-0.03em] text-white sm:justify-start">
            {theme.name}
            {theme.proOnly && <span className="rounded-md bg-purple-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-purple-200">{t.pro}</span>}
          </p>
          {theme.author && <p className="mt-1 text-sm font-medium text-white/40">{fill(t.by, { author: theme.author })}</p>}
        </div>
        <div className="flex items-center gap-4">
          {theme.palettes.length > 1 && (
            <div role="group" aria-label={t.palettes} className="flex items-center gap-1.5">
              {theme.palettes.map((item) => (
                <PaletteDot
                  key={item.id}
                  palette={item}
                  active={item.id === palette}
                  label={`${t.palettes}: ${item.name}`}
                  onClick={() => {
                    setPalettes((current) => ({
                      ...current,
                      [theme.id]: item.id,
                    }));
                    setStopped(true);
                  }}
                />
              ))}
            </div>
          )}
          {!reduced && (
            <button
              type="button"
              onClick={() => setStopped((value) => !value)}
              aria-label={stopped ? t.play : t.pause}
              title={stopped ? t.play : t.pause}
              className={`inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/15 text-xs text-white/70 transition-colors hover:border-white/30 hover:text-white ${focusRing}`}
            >
              <FontAwesomeIcon icon={stopped ? faPlay : faPause} aria-hidden="true" />
            </button>
          )}
          <button type="button" onClick={() => setViewer(true)} className={`qs-cta qs-cta-primary inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl px-5 text-sm font-semibold ${focusRing}`}>
            <FontAwesomeIcon icon={faPlay} className="text-[10px]" aria-hidden="true" />
            {t.tryLive}
          </button>
        </div>
      </div>

      <div role="group" aria-label={t.choose} ref={rail} className="qs-rail relative mx-auto mt-10 flex max-w-6xl gap-3 overflow-x-auto px-5 pb-4 sm:px-6">
        {themes.map((item, position) => {
          const active = position === index;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => pick(position)}
              aria-pressed={active}
              aria-label={item.name}
              className={`group relative w-36 shrink-0 cursor-pointer text-left sm:w-44 ${focusRing} rounded-xl`}
            >
              <span className={`relative block aspect-[16/10] overflow-hidden rounded-xl ring-1 transition-all duration-500 ${active ? "ring-white/60" : "ring-white/10 opacity-60 group-hover:opacity-100"}`}>
                {item.shots.hero?.url && <Image src={item.shots.hero.url} alt="" fill sizes="176px" className="object-cover object-top" />}
              </span>
              <span className={`mt-2 flex items-center gap-1.5 text-[13px] font-semibold ${active ? "text-white" : "text-white/45"}`}>
                {item.name}
                {item.proOnly && <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-purple-300/80">{t.pro}</span>}
              </span>
              {active && auto && <span key={`${item.id}-${index}`} className="qs-rail-progress absolute inset-x-0 top-0 h-0.5 overflow-hidden rounded-full" style={{ "--qs-duration": `${ADVANCE_MS}ms` }} />}
            </button>
          );
        })}
      </div>

      <StoreViewer open={viewer} onClose={() => setViewer(false)} src={showcasePath(locale, theme.id, palette)} title={`${theme.name} · ${stage.label}`} closeLabel={stage.close} newTabLabel={stage.newTab} />
    </section>
  );
}
