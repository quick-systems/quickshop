"use client";

import Image from "next/image";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faStripe } from "@fortawesome/free-brands-svg-icons";
import { faArrowDown, faBagShopping, faBuildingColumns, faCheck, faFloppyDisk, faServer, faTerminal } from "@fortawesome/free-solid-svg-icons";

import { focusRing } from "@/components/dash/ui";
import { useMedia, useReducedMotion } from "@/components/home/hooks";
import { Eyebrow } from "@/components/home/parts";
import { fill } from "@/content/home/copy";

// Themes the "choose a theme" moment flicks through; the last one carries the rest of the story.
const STORY_THEMES = ["blocky", "neon", "holo"];
const STAGES = 6;
const COMMAND = "lp user {player} parent add mvp";

const Scrub = createContext(null);

/** Text that types itself as the stage scrolls from `from` to `to` (0..1 of the stage). */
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
      {scrub && <span className="qs-story-caret" aria-hidden="true" />}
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

const wipe = (start) => ({
  clipPath: `inset(0 0 0 calc((1 - clamp(0, (var(--l) - ${start}) * 7, 1)) * 100%))`,
});

/** The six pictures of the story. Each reads its stage's progress from --l. */
function layers({ themes, product, t, lang }) {
  const [a, b, c] = themes;
  const final = c ?? b ?? a;
  const currency = lang === "pl" ? "PLN" : "USD";
  const language = lang === "pl" ? "Polski" : "English";

  return [
    // 1. A new shop: a name, a language, a currency.
    <div key="create" className="absolute inset-0 bg-[#0d0d11]">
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
      <span className="absolute left-[3%] top-[4%] rounded-full border border-white/10 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.06em] text-white/40 sm:px-2.5 sm:tracking-[0.14em]">{t.blank}</span>
      <div className="qs-story-card qs-story-slide-up absolute bottom-[5%] left-[4%] w-[48%] min-w-[13rem] max-w-[22rem] p-3 sm:p-4">
        <p className="text-[11px] font-semibold text-white sm:text-sm">{t.newShop}</p>
        <dl className="mt-2.5 grid gap-1.5 text-[10px] sm:mt-3 sm:gap-2 sm:text-xs">
          {[
            [t.fields.game, "Minecraft"],
            [t.fields.name, null],
            [t.fields.language, language],
            [t.fields.currency, currency],
          ].map(([label, value]) => (
            <div key={label} className="flex items-center justify-between gap-3 rounded-md bg-white/[0.04] px-2 py-1 sm:px-2.5 sm:py-1.5">
              <dt className="whitespace-nowrap text-white/40">{label}</dt>
              <dd className="truncate font-semibold text-white/85">{value ?? <ScrubText stage={0} text="Blockhaven Network" from={0.1} to={0.55} />}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>,

    // 2. A theme, then another, then another.
    <div key="theme" className="absolute inset-0">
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
    </div>,

    // 3. A product, typed in.
    <div key="product" className="absolute inset-0">
      <Shot shot={final?.shots.catalog} className="brightness-[0.4]" />
      <div className="qs-story-card qs-story-editor absolute bottom-[5%] right-[4%] top-[5%] w-[50%] min-w-[14rem] max-w-[25rem] overflow-hidden p-3 sm:p-4">
        <p className="text-[11px] font-semibold text-white sm:text-sm">{t.newProduct}</p>
        <div className="relative mt-2.5 aspect-[16/8] overflow-hidden rounded-lg bg-gradient-to-br from-white/[0.06] to-white/[0.01]">
          <Image src={product.art} alt="" fill sizes="300px" className="qs-story-art qs-pixelated object-contain" />
        </div>
        <div className="mt-2.5 grid gap-1.5 text-[10px] sm:text-xs">
          <p className="rounded-md bg-white/[0.04] px-2.5 py-1.5 font-semibold text-white">
            <ScrubText stage={2} text={product.name} from={0.12} to={0.34} />
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            <p className="rounded-md bg-white/[0.04] px-2.5 py-1.5 font-semibold text-white">
              <ScrubText stage={2} text={product.priceLabel} from={0.34} to={0.46} />
            </p>
            <p className="truncate rounded-md bg-white/[0.04] px-2.5 py-1.5 text-white/70">{product.category}</p>
          </div>
          <p className="flex items-center gap-2 rounded-md bg-black/40 px-2.5 py-1.5 font-mono text-emerald-300">
            <FontAwesomeIcon icon={faTerminal} className="text-[9px] text-white/30" aria-hidden="true" />
            <ScrubText stage={2} text={COMMAND} from={0.46} to={0.74} className="truncate" />
          </p>
        </div>
        <p className="qs-story-tick mt-2.5 flex items-center gap-2 rounded-md bg-emerald-400/10 px-2.5 py-1.5 text-[10px] font-semibold text-emerald-300 sm:text-xs" style={{ "--at": 0.8 }}>
          <FontAwesomeIcon icon={faFloppyDisk} aria-hidden="true" />
          {t.saved}
        </p>
      </div>
    </div>,

    // 4. A player adds it to the cart and heads to checkout.
    <div key="buy" className="absolute inset-0">
      <Shot shot={final?.shots.catalog} className="qs-story-zoom" />
      <div className="qs-story-card qs-story-rise absolute right-[4%] top-[6%] flex w-[44%] min-w-[12rem] max-w-[20rem] items-center gap-3 p-2.5 sm:p-3" style={{ "--at": 0.1 }}>
        <span className="relative h-9 w-12 shrink-0 overflow-hidden rounded-md bg-white/[0.05] sm:h-11 sm:w-14">
          <Image src={product.art} alt="" fill sizes="56px" className="qs-pixelated scale-[1.6] object-contain" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[11px] font-semibold text-white sm:text-sm">{product.name}</span>
          <span className="block text-[10px] font-medium text-emerald-300 sm:text-xs">{t.added}</span>
        </span>
      </div>
      <div
        className="qs-story-rise absolute bottom-[6%] right-[4%] flex items-center gap-2 rounded-full bg-white px-3.5 py-2 text-[11px] font-semibold text-black shadow-[0_20px_40px_-12px_rgba(0,0,0,0.8)] sm:text-sm"
        style={{ "--at": 0.5 }}
      >
        <FontAwesomeIcon icon={faBagShopping} aria-hidden="true" />
        {t.checkout} · {product.priceLabel}
      </div>
    </div>,

    // 5. Stripe takes the payment, on the seller's own account.
    <div key="stripe" className="absolute inset-0 bg-[#07070a]">
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-[6%] sm:gap-3">
        <div className="qs-story-card qs-story-rise flex w-full max-w-[22rem] items-center gap-3 p-3 sm:p-4" style={{ "--at": 0.04 }}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#635bff] text-lg text-white sm:h-11 sm:w-11">
            <FontAwesomeIcon icon={faStripe} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-medium text-white/45 sm:text-xs">Blockhaven Network</p>
            <p className="text-sm font-semibold text-white tabular-nums sm:text-base">{product.priceLabel}</p>
          </div>
          <span className="qs-story-tick flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-2 py-1 text-[10px] font-bold text-emerald-300 sm:text-xs" style={{ "--at": 0.25 }}>
            <FontAwesomeIcon icon={faCheck} aria-hidden="true" />
            {t.paid}
          </span>
        </div>
        <span className="qs-story-tick text-xs text-white/25" style={{ "--at": 0.38 }} aria-hidden="true">
          <FontAwesomeIcon icon={faArrowDown} />
        </span>
        <div className="qs-story-card qs-story-rise flex w-full max-w-[22rem] items-center justify-between gap-3 p-3 ring-1 ring-[#635bff]/40 sm:p-4" style={{ "--at": 0.42 }}>
          <span className="text-[12px] font-semibold text-white sm:text-sm">{t.account}</span>
          <span className="text-[12px] font-semibold text-emerald-300 tabular-nums sm:text-sm">+{product.priceLabel}</span>
        </div>
        <span className="qs-story-tick text-xs text-white/25" style={{ "--at": 0.6 }} aria-hidden="true">
          <FontAwesomeIcon icon={faArrowDown} />
        </span>
        <div className="qs-story-rise flex w-full max-w-[22rem] items-center gap-2.5 rounded-xl border border-white/10 px-3 py-2.5 sm:px-4" style={{ "--at": 0.64 }}>
          <FontAwesomeIcon icon={faBuildingColumns} className="text-xs text-white/50" aria-hidden="true" />
          <span className="text-[11px] font-medium text-white/60 sm:text-xs">
            {t.payout} <span className="text-white/35">· {t.schedule}</span>
          </span>
        </div>
      </div>
    </div>,

    // 6. The plugin runs the command in game.
    <div key="deliver" className="absolute inset-0 bg-[#07070a]">
      <Shot shot={final?.shots.hero} className="scale-105 opacity-25 blur-md" />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-[6%] sm:gap-4">
        <div className="qs-story-card qs-story-rise w-full max-w-[25rem] p-3 font-mono text-[10px] sm:p-4 sm:text-xs" style={{ "--at": 0.08 }}>
          <p className="flex items-center gap-1.5 font-sans text-[10px] font-semibold text-white/40 sm:text-[11px]">
            <FontAwesomeIcon icon={faServer} className="text-[9px]" aria-hidden="true" />
            {t.ran}
          </p>
          <p className="mt-2 text-emerald-300">
            <span className="text-white/30">&gt; </span>
            {COMMAND.replace("{player}", "Steve")}
          </p>
        </div>
        <div className="qs-mc-chat qs-story-rise w-full max-w-[25rem] rounded-xl p-3 font-mono text-[10px] sm:p-4 sm:text-xs" style={{ "--at": 0.38 }}>
          <span className="text-[#ffaa00]">[Server]</span> <span className="text-[#55ff55]">{fill(t.chat, { player: "Steve", product: product.name })}</span>
        </div>
      </div>
    </div>,
  ];
}

function Frame({ children }) {
  return <div className="qs-story-frame relative aspect-[16/13] w-full overflow-hidden rounded-2xl sm:aspect-[16/10]">{children}</div>;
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
      sticky.style.setProperty("--p", p.toFixed(4));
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

  // Jumps to a stage, a little past its first frame.
  const jump = (index) => {
    const section = sectionRef.current;
    if (!section) return;
    const span = section.offsetHeight - window.innerHeight;
    window.scrollTo({
      top: section.offsetTop + span * ((index + 0.08) / STAGES),
      behavior: "smooth",
    });
  };

  if (storyThemes.length === 0) return null;
  const pictures = layers({ themes: storyThemes, product, t, lang });

  if (reduced) {
    return (
      <section id="how" aria-labelledby="story-title" className="relative scroll-mt-16 px-5 py-28 sm:px-6">
        <div className="mx-auto max-w-5xl">
          <Eyebrow>{t.eyebrow}</Eyebrow>
          <h2 id="story-title" className="mt-5 text-4xl font-semibold tracking-[-0.04em] text-white sm:text-6xl">
            {t.title}
          </h2>
          <ol className="mt-14 grid gap-14">
            {t.stages.map((item, index) => (
              <li key={item.title} className="grid items-center gap-6 lg:grid-cols-[1fr_1.6fr]">
                <div>
                  <p className="font-mono text-xs text-purple-300/80">0{index + 1}</p>
                  <h3 className="mt-2 text-2xl font-semibold tracking-tight text-white">{item.title}</h3>
                  <p className="mt-2 text-base font-medium text-white/50">{item.text}</p>
                </div>
                <div className="qs-story-static" data-sub="2" style={{ "--l": 1 }}>
                  <Frame>{pictures[index]}</Frame>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    );
  }

  return (
    <section id="how" ref={sectionRef} aria-labelledby="story-title" className="relative h-[460vh]">
      <Scrub.Provider value={scrub}>
        <div ref={stickyRef} data-stage="0" data-sub="0" className="qs-story sticky top-0 flex h-[100svh] items-center overflow-hidden" style={{ "--l": 0, "--p": 0 }}>
          <div className="qs-story-light" aria-hidden="true" />
          <div className="relative mx-auto grid w-full max-w-7xl items-center gap-6 px-5 pt-14 sm:px-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.7fr)] lg:gap-14 lg:pt-0">
            <div className="order-2 lg:order-1">
              <div className="hidden lg:block">
                <Eyebrow>{t.eyebrow}</Eyebrow>
                <h2 id="story-title" className="mt-4 text-[2.5rem] font-semibold leading-[1.02] tracking-[-0.045em] text-white">
                  {t.title}
                </h2>
              </div>
              <ol className="grid gap-0.5 lg:mt-9">
                {t.stages.map((item, index) => {
                  const active = index === stage;
                  return (
                    <li key={item.title} className={active || wide ? "" : "hidden"}>
                      <button
                        type="button"
                        onClick={() => jump(index)}
                        aria-current={active ? "step" : undefined}
                        className={`relative w-full cursor-pointer rounded-xl py-2 pl-12 pr-3 text-left transition-colors duration-300 ${active ? "" : "hover:bg-white/[0.03]"} ${focusRing}`}
                      >
                        <span
                          className={`absolute left-2 top-2.5 flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11px] font-bold transition-colors duration-300 ${
                            index < stage ? "bg-purple-500/25 text-purple-200" : active ? "bg-white text-black" : "bg-white/[0.06] text-white/35"
                          }`}
                          aria-hidden="true"
                        >
                          {index < stage ? <FontAwesomeIcon icon={faCheck} className="text-[9px]" /> : index + 1}
                        </span>
                        <span className={`block text-lg font-semibold tracking-[-0.02em] transition-colors duration-300 lg:text-xl ${active ? "text-white" : "text-white/35"}`}>{item.title}</span>
                        <span className={`grid transition-[grid-template-rows,opacity] duration-300 ${active ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
                          <span className="overflow-hidden">
                            <span className="block pt-1 text-[15px] font-medium leading-relaxed text-white/50">{item.text}</span>
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
              <div className="mt-4 h-1 overflow-hidden rounded-full bg-white/10 lg:ml-12 lg:mt-6" aria-hidden="true">
                <span className="qs-story-progress block h-full rounded-full bg-gradient-to-r from-purple-500 to-purple-300" />
              </div>
            </div>
            <div className="order-1 lg:order-2">
              <h2 className="sr-only lg:hidden">{t.title}</h2>
              <Frame>
                {pictures.map((picture, index) => (
                  <div key={index} data-layer={index} className="qs-story-layer absolute inset-0">
                    {picture}
                  </div>
                ))}
              </Frame>
            </div>
          </div>
        </div>
      </Scrub.Provider>
    </section>
  );
}
