"use client";

import Image from "next/image";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheck, faFloppyDisk, faTerminal } from "@fortawesome/free-solid-svg-icons";

import { useMedia, useReducedMotion } from "@/components/home/hooks";
import { focusRing } from "@/components/dash/ui";
import { Eyebrow } from "@/components/home/parts";
import { fill } from "@/content/home/copy";

// Themes the "pick a theme" moment flicks through; the last one carries the rest of the story.
const STORY_THEMES = ["blocky", "neon", "holo"];
const STAGES = 6;

const Scrub = createContext(null);

/** Text that types itself as the stage scrolls from `from` to `to` (0..1). */
function ScrubText({ stage, text, from = 0, to = 1, className = "" }) {
  const scrub = useContext(Scrub);
  const ref = useRef(null);
  useEffect(() => {
    if (!scrub) return undefined;
    const paint = (current, local) => {
      const node = ref.current;
      if (!node) return;
      const shown = current > stage ? 1 : current < stage ? 0 : Math.min(1, Math.max(0, (local - from) / (to - from)));
      const next = text.slice(0, Math.round(shown * text.length));
      if (node.textContent !== next) node.textContent = next;
    };
    return scrub.subscribe(paint);
  }, [scrub, stage, text, from, to]);
  return (
    <span className={className}>
      <span ref={ref}>{scrub ? "" : text}</span>
      <span className="qs-story-caret" aria-hidden="true" />
    </span>
  );
}

function Shot({ shot, sizes = "(max-width: 1024px) 100vw, 900px", className = "", style }) {
  if (!shot?.url) return null;
  return (
    <div className={`absolute inset-0 ${className}`} style={style}>
      <Image src={shot.url} alt="" fill sizes={sizes} className="object-cover object-top" />
    </div>
  );
}

function Layer({ index, children, className = "" }) {
  return (
    <div data-layer={index} className={`qs-story-layer absolute inset-0 ${className}`}>
      {children}
    </div>
  );
}

const wipe = (start) => ({ clipPath: `inset(0 0 0 calc((1 - clamp(0, (var(--l) - ${start}) * 7, 1)) * 100%))` });

function Visual({ themes, product, t, lang }) {
  const [a, b, c] = themes;
  const final = c ?? b ?? a;
  const covers = final ? final.palettes.slice(0, 3).map((palette) => final.covers[palette.id]).filter(Boolean) : [];
  const currency = lang === "pl" ? "PLN · Złoty" : "USD · US dollar";
  const language = lang === "pl" ? "Polski" : "English";

  return (
    <div className="qs-story-frame relative aspect-[16/11] w-full overflow-hidden rounded-2xl sm:aspect-[16/10]">
      {/* 1. A blank store */}
      <Layer index={0} className="bg-[#0d0d11]">
        <div className="absolute inset-0 flex flex-col items-center px-[6%] pt-[7%]">
          <span className="h-[9%] w-[6%] rounded-lg border border-dashed border-white/15" />
          <p className="mt-[2.5%] text-[clamp(0.9rem,2.4vw,1.9rem)] font-semibold tracking-tight text-white/85">
            <ScrubText stage={0} text="Blockhaven Network" from={0.1} to={0.55} />
          </p>
          <span className="mt-[1.5%] h-[2.2%] w-[34%] rounded-full bg-white/[0.06]" />
          <div className="mt-[5%] grid w-full grid-cols-4 gap-[2%]">
            {Array.from({ length: 8 }, (_, index) => (
              <span key={index} className="aspect-[4/3] rounded-lg border border-white/[0.06] bg-white/[0.025]" />
            ))}
          </div>
        </div>
        <span className="absolute left-[3%] top-[4%] rounded-full border border-white/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">{t.blank}</span>
        <div className="qs-story-card qs-story-wizard absolute bottom-[5%] left-[4%] w-[46%] min-w-[13rem] max-w-[22rem] p-3 sm:p-4">
          <p className="text-[11px] font-semibold text-white sm:text-sm">New shop</p>
          <dl className="mt-2.5 grid gap-1.5 text-[10px] sm:mt-3 sm:gap-2 sm:text-xs">
            {[
              ["Game", "Minecraft"],
              ["Shop name", null],
              ["Store language", language],
              ["Currency", currency],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-3 rounded-md bg-white/[0.04] px-2 py-1.5 sm:px-2.5">
                <dt className="text-white/40">{label}</dt>
                <dd className="truncate font-semibold text-white/85">{value ?? <ScrubText stage={0} text="Blockhaven Network" from={0.1} to={0.55} />}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Layer>

      {/* 2. A theme, then another, then another */}
      <Layer index={1}>
        <Shot shot={a?.shots.hero} />
        <Shot shot={b?.shots.hero} style={wipe(0.28)} />
        <Shot shot={final?.shots.hero} style={wipe(0.62)} />
        <div className="qs-story-picker absolute bottom-[5%] left-1/2 flex -translate-x-1/2 gap-1 rounded-full p-1">
          {[a, b, final].filter(Boolean).map((theme, index) => (
            <span key={theme.id} data-pick={index} className="whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold sm:px-3.5 sm:text-xs">
              {theme.name}
            </span>
          ))}
        </div>
      </Layer>

      {/* 3. Palettes and the store's own details */}
      <Layer index={2}>
        <Shot shot={final?.shots.hero} />
        {covers.slice(1).map((url, index) => (
          <Shot key={url} shot={{ url }} style={wipe(0.2 + index * 0.3)} />
        ))}
        <div className="qs-story-card absolute right-[4%] top-[6%] w-[42%] min-w-[12rem] max-w-[19rem] p-3 sm:p-4">
          <p className="text-[11px] font-semibold text-white sm:text-sm">{final?.name}</p>
          <div className="mt-2 flex gap-1.5">
            {(final?.palettes ?? []).slice(0, 4).map((palette, index) => (
              <span
                key={palette.id}
                data-swatch={index}
                className="h-4 w-4 rounded-full ring-1 ring-white/20 sm:h-5 sm:w-5"
                style={{ background: `conic-gradient(${palette.swatch?.bg ?? "#111"} 0 50%, ${palette.swatch?.accent ?? "#a855f7"} 50%)` }}
              />
            ))}
          </div>
          <ul className="mt-3 grid gap-1.5 text-[10px] font-semibold text-white/80 sm:text-xs">
            {t.settings.map((item, index) => (
              <li key={item} className="qs-story-tick flex items-center gap-2" style={{ "--at": 0.15 + index * 0.18 }}>
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-400/15 text-[8px] text-emerald-300">
                  <FontAwesomeIcon icon={faCheck} aria-hidden="true" />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>
      </Layer>

      {/* 4. A product, typed in */}
      <Layer index={3}>
        <Shot shot={final?.shots.catalog} className="brightness-[0.45]" />
        <div className="qs-story-card qs-story-editor absolute bottom-[5%] right-[4%] top-[5%] w-[50%] min-w-[14rem] max-w-[25rem] overflow-hidden p-3 sm:p-4">
          <p className="text-[11px] font-semibold text-white sm:text-sm">New product</p>
          <div className="relative mt-2.5 aspect-[16/8] overflow-hidden rounded-lg bg-gradient-to-br from-white/[0.06] to-white/[0.01]">
            <Image src={product.art} alt="" fill sizes="300px" className="qs-story-art qs-pixelated object-contain" />
          </div>
          <div className="mt-2.5 grid gap-1.5 text-[10px] sm:text-xs">
            <p className="rounded-md bg-white/[0.04] px-2.5 py-1.5 font-semibold text-white">
              <ScrubText stage={3} text={product.name} from={0.12} to={0.34} />
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              <p className="rounded-md bg-white/[0.04] px-2.5 py-1.5 font-semibold text-white">
                <ScrubText stage={3} text={product.priceLabel} from={0.34} to={0.46} />
              </p>
              <p className="rounded-md bg-white/[0.04] px-2.5 py-1.5 text-white/70">{product.category}</p>
            </div>
            <p className="flex items-center gap-2 rounded-md bg-black/40 px-2.5 py-1.5 font-mono text-emerald-300">
              <FontAwesomeIcon icon={faTerminal} className="text-[9px] text-white/30" aria-hidden="true" />
              <ScrubText stage={3} text="lp user {player} parent add mvp" from={0.46} to={0.74} className="truncate" />
            </p>
          </div>
          <p className="qs-story-tick mt-2.5 flex items-center gap-2 rounded-md bg-emerald-400/10 px-2.5 py-1.5 text-[10px] font-semibold text-emerald-300 sm:text-xs" style={{ "--at": 0.8 }}>
            <FontAwesomeIcon icon={faFloppyDisk} aria-hidden="true" />
            {t.saved}
          </p>
        </div>
      </Layer>

      {/* 5. Shopping */}
      <Layer index={4}>
        <Shot shot={final?.shots.checkout} className="qs-story-zoom" />
      </Layer>

      {/* 6. Paid, delivered */}
      <Layer index={5} className="bg-[#07070a]">
        <Shot shot={final?.shots.checkout} className="scale-105 opacity-30 blur-md" />
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-[6%] sm:gap-4">
          <div className="qs-story-card qs-story-rise flex w-full max-w-[24rem] items-center gap-3 p-3 sm:p-4" style={{ "--at": 0.05 }}>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-400/15 text-emerald-300 sm:h-11 sm:w-11">
              <FontAwesomeIcon icon={faCheck} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white sm:text-base">{t.paid} · {product.priceLabel}</p>
              <p className="truncate text-[11px] font-medium text-white/45 sm:text-xs">{t.onStripe}</p>
            </div>
          </div>
          <div className="qs-story-card qs-story-rise w-full max-w-[24rem] p-3 font-mono text-[10px] sm:p-4 sm:text-xs" style={{ "--at": 0.4 }}>
            <p className="text-white/70">
              <span className="text-white/40">[Server]</span> {fill(t.chat, { player: "Steve", product: product.name })}
            </p>
            <p className="mt-1.5 text-emerald-300">&gt; lp user Steve parent add mvp</p>
            <p className="mt-1.5 flex items-center gap-1.5 text-white/50">
              <FontAwesomeIcon icon={faCheck} className="text-emerald-400" aria-hidden="true" />
              {t.ran}
            </p>
          </div>
        </div>
      </Layer>
    </div>
  );
}

export default function Story({ themes, product, t, lang }) {
  const reduced = useReducedMotion();
  const wide = useMedia("(min-width: 1024px)");
  const picked = STORY_THEMES.map((id) => themes.find((theme) => theme.id === id)).filter(Boolean);
  const storyThemes = picked.length === 3 ? picked : themes.filter((theme) => theme.shots.hero).slice(0, 3);
  const sectionRef = useRef(null);
  const stickyRef = useRef(null);
  const listeners = useRef(new Set());
  const position = useRef({ stage: 0, local: 0 });
  const [stage, setStage] = useState(0);
  const [scrub] = useState(() => ({
    subscribe(listener) {
      listeners.current.add(listener);
      listener(position.current.stage, position.current.local);
      return () => listeners.current.delete(listener);
    },
  }));

  useEffect(() => {
    if (reduced) return undefined;
    let raf = 0;
    const update = () => {
      raf = 0;
      const section = sectionRef.current;
      const sticky = stickyRef.current;
      if (!section || !sticky) return;
      const rect = section.getBoundingClientRect();
      const span = Math.max(1, rect.height - window.innerHeight);
      const p = Math.min(0.9999, Math.max(0, -rect.top / span));
      const current = Math.floor(p * STAGES);
      const local = p * STAGES - current;
      position.current = { stage: current, local };
      sticky.style.setProperty("--l", local.toFixed(4));
      sticky.dataset.stage = String(current);
      sticky.dataset.sub = String(local < 0.3 ? 0 : local < 0.64 ? 1 : 2);
      for (const listener of listeners.current) listener(current, local);
      setStage((previous) => (previous === current ? previous : current));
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
  }, [reduced]);

  const jump = (index) => {
    const section = sectionRef.current;
    if (!section) return;
    const span = section.offsetHeight - window.innerHeight;
    window.scrollTo({ top: section.offsetTop + span * ((index + 0.04) / STAGES), behavior: "smooth" });
  };

  if (storyThemes.length === 0) return null;

  if (reduced) {
    return (
      <section aria-labelledby="story-title" className="relative px-5 py-28 sm:px-6">
        <div className="mx-auto max-w-5xl">
          <Eyebrow>{t.eyebrow}</Eyebrow>
          <h2 id="story-title" className="mt-5 text-4xl font-semibold tracking-[-0.04em] text-white sm:text-6xl">{t.title}</h2>
          <ol className="mt-14 grid gap-16">
            {t.stages.map((item, index) => (
              <li key={item.title} className="grid items-center gap-6 lg:grid-cols-[1fr_1.6fr]">
                <div>
                  <p className="font-mono text-xs text-purple-300/80">0{index + 1}</p>
                  <h3 className="mt-2 text-2xl font-semibold tracking-tight text-white">{item.title}</h3>
                  <p className="mt-2 text-base font-medium text-white/50">{item.text}</p>
                </div>
                <div className="qs-story-static" data-stage={index} data-sub="2" style={{ "--l": 1 }}>
                  <Visual themes={storyThemes} product={product} t={t} lang={lang} />
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    );
  }

  return (
    <section ref={sectionRef} aria-labelledby="story-title" className="relative h-[620vh]">
      <Scrub.Provider value={scrub}>
        <div ref={stickyRef} data-stage="0" data-sub="0" className="qs-story sticky top-0 flex h-[100svh] items-center overflow-hidden" style={{ "--l": 0 }}>
          <div className="qs-story-light" aria-hidden="true" />
          <div className="relative mx-auto grid w-full max-w-7xl items-center gap-6 px-5 sm:px-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.7fr)] lg:gap-14">
            <div className="order-2 lg:order-1">
              <div className="hidden lg:block">
                <Eyebrow>{t.eyebrow}</Eyebrow>
                <h2 id="story-title" className="mt-4 text-[2.6rem] font-semibold leading-[1.02] tracking-[-0.045em] text-white">{t.title}</h2>
              </div>
              <ol className="mt-0 grid gap-1 lg:mt-10">
                {t.stages.map((item, index) => {
                  const active = index === stage;
                  return (
                    <li key={item.title} className={active || wide ? "" : "hidden"}>
                      <button
                        type="button"
                        onClick={() => jump(index)}
                        aria-current={active ? "step" : undefined}
                        className={`qs-story-step relative w-full cursor-pointer rounded-xl py-2.5 pl-5 pr-3 text-left transition-colors duration-500 ${active ? "" : "hover:bg-white/[0.03]"} ${focusRing}`}
                      >
                        <span className="absolute bottom-3 left-0 top-3 w-px overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                          {active && <span className="qs-story-bar absolute inset-x-0 top-0 h-full bg-purple-400" />}
                        </span>
                        <span className={`block text-lg font-semibold tracking-[-0.02em] transition-colors duration-500 lg:text-xl ${active ? "text-white" : "text-white/30"}`}>
                          {item.title}
                        </span>
                        <span className={`grid transition-[grid-template-rows,opacity] duration-500 ${active ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
                          <span className="overflow-hidden">
                            <span className="block pt-1.5 text-[15px] font-medium leading-relaxed text-white/50">{item.text}</span>
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
              <div className="mt-4 flex gap-1.5 lg:hidden" aria-hidden="true">
                {t.stages.map((item, index) => (
                  <span key={item.title} className={`h-1 flex-1 rounded-full transition-colors duration-500 ${index <= stage ? "bg-purple-400" : "bg-white/10"}`} />
                ))}
              </div>
            </div>
            <div className="order-1 lg:order-2">
              <h2 className="sr-only lg:hidden">{t.title}</h2>
              <Visual themes={storyThemes} product={product} t={t} lang={lang} />
            </div>
          </div>
        </div>
      </Scrub.Provider>
    </section>
  );
}
