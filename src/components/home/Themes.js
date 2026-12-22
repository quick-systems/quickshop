"use client";

import Image from "next/image";
import { useCallback, useId, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronDown, faPlay } from "@fortawesome/free-solid-svg-icons";

import { focusRing } from "@/components/dash/ui";
import { fill, plural } from "@/content/home/copy";
import { SectionHead } from "@/components/home/parts";
import { StoreViewer } from "@/components/home/StoreFrame";
import { showcasePath } from "@/components/home/store-frame";

// Cards before "show all": two rows of 3 below 1024px, two rows of 4 above, one more row of 2 on phones.
const FIRST = 6;
const FIRST_WIDE = 8;

// A palette as a small swatch: its accent on its background.
function swatch(palette) {
  const s = palette?.swatch ?? {};
  return { background: `radial-gradient(circle, ${s.accent ?? "#a855f7"} 0 40%, ${s.bg ?? "#111"} 44%)` };
}

function ThemeCard({ theme, href, t, lang, onOpen }) {
  const shot = theme.shots.hero?.url ?? theme.covers[theme.palettes[0]?.id] ?? null;
  const count = theme.palettes.length;
  return (
    <a
      href={href}
      onClick={(event) => {
        // A plain click opens the store over the page; a modified click opens the page as usual.
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onOpen(theme.id);
      }}
      className={`qs-theme-card group block h-full rounded-2xl p-1.5 ${focusRing}`}
    >
      <span className="relative block aspect-[16/10] overflow-hidden rounded-xl bg-[#0c0c10]">
        {shot && (
          <Image
            src={shot}
            alt=""
            fill
            sizes="(min-width: 1152px) 272px, (min-width: 1024px) 24vw, (min-width: 768px) 31vw, 46vw"
            className="qs-theme-shot object-cover object-top"
          />
        )}
        {theme.proOnly && (
          <span className="absolute left-2 top-2 rounded-md bg-black/75 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-purple-200 ring-1 ring-purple-400/30">
            {t.pro}
          </span>
        )}
        <span className="qs-theme-try absolute bottom-2 right-2 hidden items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-black sm:inline-flex" aria-hidden="true">
          <FontAwesomeIcon icon={faPlay} className="text-[8px]" />
          {t.tryLive}
        </span>
      </span>
      <span className="block px-1.5 pb-1.5 pt-2.5">
        <span className="block truncate text-[14px] font-semibold text-white sm:text-[15px]">{theme.name}</span>
        <span className="mt-0.5 flex min-h-4 items-center justify-between gap-2">
          <span className="min-w-0 truncate text-[12px] font-medium text-white/40">{theme.author ? fill(t.by, { author: theme.author }) : ""}</span>
          {count > 0 && (
            <span className="flex shrink-0 items-center -space-x-1 sm:gap-1 sm:space-x-0" title={`${count} ${plural(count, t.palettes, lang)}`}>
              {theme.palettes.map((palette) => (
                <span key={palette.id} className="h-3 w-3 rounded-full ring-2 ring-[var(--qs-raised,#0e0e12)] sm:h-3.5 sm:w-3.5 sm:ring-1 sm:ring-white/20" style={swatch(palette)} aria-hidden="true" />
              ))}
              <span className="sr-only">
                {count} {plural(count, t.palettes, lang)}
              </span>
            </span>
          )}
        </span>
      </span>
    </a>
  );
}

/** Every theme as a card from its real screenshots, each opening its live store, then the editor demo. */
export default function Themes({ themes, themeCount, locale, lang = "en", t, stage, children }) {
  const gridId = useId();
  const gridRef = useRef(null);
  const [all, setAll] = useState(false);
  const [openId, setOpenId] = useState(null);
  const open = themes.find((theme) => theme.id === openId) ?? null;
  const close = useCallback(() => setOpenId(null), []);

  const toggle = () => {
    const collapsing = all;
    setAll(!all);
    // Folding the list away from below would leave the visitor past the section: bring the grid back.
    if (collapsing) requestAnimationFrame(() => gridRef.current?.scrollIntoView({ block: "nearest" }));
  };

  const hiddenClass = (index) => {
    if (index < FIRST) return "";
    // Shown by "show all": they come in; the two that wide screens already showed stay put.
    if (all) return index < FIRST_WIDE ? "qs-card-in qs-card-in-narrow" : "qs-card-in";
    return index < FIRST_WIDE ? "hidden lg:block" : "hidden";
  };

  return (
    <section id="themes" aria-labelledby="themes-title" className="relative isolate scroll-mt-16 py-16 sm:py-24">
      <div className="qs-section-light qs-showcase-light" data-scroll aria-hidden="true" />
      <SectionHead id="themes-title" eyebrow={t.eyebrow} title={fill(t.title, { count: themeCount, themes: plural(themeCount, t.nouns, lang) })} sub={t.sub} />

      <div className="mx-auto mt-10 max-w-6xl px-3 sm:mt-14 sm:px-6">
        <ul ref={gridRef} id={gridId} className="grid scroll-mt-24 grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3 lg:grid-cols-4" data-reveal-stagger="rise">
          {themes.map((theme, index) => (
            <li key={theme.id} className={hiddenClass(index)} style={all && index >= FIRST ? { "--j": Math.min(index - FIRST, 12) } : undefined}>
              <ThemeCard theme={theme} href={showcasePath(locale, theme.id) ?? "#themes"} t={t} lang={lang} onOpen={setOpenId} />
            </li>
          ))}
        </ul>
        {themes.length > FIRST && (
          <div className={`mt-6 flex justify-center ${themes.length <= FIRST_WIDE ? "lg:hidden" : ""}`}>
            <button
              type="button"
              onClick={toggle}
              aria-expanded={all}
              aria-controls={gridId}
              className={`qs-cta qs-cta-ghost inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl px-5 text-sm font-semibold ${focusRing}`}
            >
              {all ? t.showLess : fill(t.showAll, { count: themes.length })}
              <FontAwesomeIcon icon={faChevronDown} className={`text-[10px] transition-transform duration-300 ${all ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {children}

      <StoreViewer
        open={Boolean(open)}
        onClose={close}
        src={open ? showcasePath(locale, open.id) : null}
        title={open ? `${open.name} · ${stage.label}` : ""}
        closeLabel={stage.close}
        newTabLabel={stage.newTab}
      />
    </section>
  );
}
