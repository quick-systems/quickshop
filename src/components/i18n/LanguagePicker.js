"use client";

import { useId, useLayoutEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { focusRing } from "@/components/dash/ui";
import { Check, Chevron, menuOptionClass, menuPanelClass, useMenuLeave, useMenuPlace, usePresence } from "@/components/ui/menu";
import { saveLang } from "@/lib/home-lang";
import { bestLanguage, findLanguages, foldText } from "@/lib/language-search";
import { LOCALES, localeInfo } from "@/lib/locales";

const MENU_WIDTH = 288;
const MENU_HEIGHT = 352;

const BUTTONS = {
  bar: `h-9 gap-1.5 rounded-lg bg-white/[0.04] px-2.5 font-mono text-[11px] font-bold tracking-wider text-white/75 ring-1 ring-white/[0.08] hover:bg-white/[0.07] hover:text-white [@media(pointer:coarse)]:h-10 ${focusRing}`,
  field:
    "w-full justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white outline-none hover:border-purple-500/40 focus-visible:border-purple-500/60 focus-visible:ring-2 focus-visible:ring-purple-500/30",
};

/** The site's language, and how to change it: saves the choice and renders the page again in it. */
function useSiteLanguage(value) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [current, show] = useOptimistic(value);
  const change = (lang) => {
    saveLang(lang);
    startTransition(() => {
      show(lang);
      const url = new URL(window.location.href);
      if (url.searchParams.has("lang")) {
        // A ?lang= in the address would outrank the saved choice.
        url.searchParams.delete("lang");
        router.replace(`${url.pathname}${url.search}${url.hash}`, { scroll: false });
      }
      router.refresh();
    });
  };
  return { current, change, pending };
}

function Globe() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0 text-white/45" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.3" />
      <path d="M1.75 8h12.5M8 1.75c1.7 1.75 2.5 3.83 2.5 6.25S9.7 12.5 8 14.25M8 1.75C6.3 3.5 5.5 5.58 5.5 8s.8 4.5 2.5 6.25" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

/**
 * The language picker: one of the 19 languages, each in its own name. Without onChange it changes the site's language;
 * with it, it is a form control. "bar" is the small button of headers and menus, "field" the full width one of forms.
 * inherit ({ label }) adds a first option for "no language of its own", with the value null.
 *
 * The menu is a popover, so it opens above everything and no scrolling parent cuts it. Focus stays in the filter, or
 * on the list where a filter would bring up a touch keyboard, and aria-activedescendant names the active row.
 */
export default function LanguagePicker({ value, onChange, label, variant = "bar", align = "left", placement = "bottom", className = "", disabled = false, inherit = null }) {
  const id = useId();
  const site = useSiteLanguage(value);
  const [open, setOpen] = useState(false);
  const [shown, closing] = usePresence(open);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(null);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const filterRef = useRef(null);
  const listRef = useRef(null);

  const picked = onChange ? value : site.current;
  const inherited = Boolean(inherit) && (picked === null || picked === undefined);
  const selected = inherited ? { code: null, label: inherit.label } : localeInfo(picked);

  const optionsFor = (text) => [
    ...(inherit && foldText(inherit.label).includes(foldText(text)) ? [{ code: null, label: inherit.label }] : []),
    ...findLanguages(text),
  ];
  const options = optionsFor(query);
  const activeIndex = Math.max(0, options.findIndex((option) => option.code === active));
  const optionId = (option) => `${id}-${option.code ?? "inherit"}`;
  const activeId = options.length ? optionId(options[activeIndex]) : undefined;

  const show = () => {
    setQuery("");
    setActive(selected.code);
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    buttonRef.current?.focus({ preventScroll: true });
  };
  const choose = (code) => {
    close();
    if (code === selected.code) return;
    if (onChange) onChange(code);
    else site.change(code);
  };
  const filter = (text) => {
    setQuery(text);
    setActive(foldText(text) ? bestLanguage(text, optionsFor(text).filter((option) => option.code))?.code ?? null : selected.code);
  };

  const field = variant === "field";
  useMenuPlace({ shown, buttonRef, menuRef, onHidden: () => setOpen(false), width: field ? 256 : MENU_WIDTH, height: MENU_HEIGHT, wide: field, align, placement });
  useMenuLeave({ open, rootRef, buttonRef, onLeave: () => setOpen(false) });

  useLayoutEffect(() => {
    if (open && activeId) document.getElementById(activeId)?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [open, activeId]);

  useLayoutEffect(() => {
    if (!open) return;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    (touch ? listRef : filterRef).current?.focus({ preventScroll: true });
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "center", behavior: "instant" });
  }, [open]);

  const onMenuKey = (event) => {
    if (event.nativeEvent?.isComposing) return;
    const last = options.length - 1;
    const target = {
      ArrowDown: activeIndex === last ? 0 : activeIndex + 1,
      ArrowUp: activeIndex === 0 ? last : activeIndex - 1,
      Home: 0,
      End: last,
    }[event.key];
    const typing = event.target === filterRef.current;
    if (target !== undefined) {
      event.preventDefault();
      if (options[target]) setActive(options[target].code);
    } else if (event.key === "Enter" || (event.key === " " && !typing)) {
      event.preventDefault();
      if (options[activeIndex]) choose(options[activeIndex].code);
    } else if (event.key === "Tab") {
      // Focus goes back to the button first, so Tab moves on to the control after it.
      if (event.shiftKey) event.preventDefault();
      close();
    } else if (!typing && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      filterRef.current?.focus({ preventScroll: true });
    }
  };

  const onButtonKey = (event) => {
    if (open || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return;
    event.preventDefault();
    show();
  };

  return (
    // The names of the languages are not the page's language (see CookieConsent).
    <div ref={rootRef} data-lang-ignore className={`relative ${variant === "field" ? "w-full" : "inline-flex shrink-0"} ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-label={`${label}: ${selected.label}`}
        aria-busy={site.pending || undefined}
        title={variant === "bar" ? label : undefined}
        onClick={() => (open ? close() : show())}
        onKeyDown={onButtonKey}
        className={`inline-flex cursor-pointer items-center transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${BUTTONS[variant] ?? BUTTONS.bar}`}
      >
        {variant === "field" ? (
          <span className="flex min-w-0 items-center gap-2">
            {selected.code ? <span className="font-mono font-bold">{selected.code.toUpperCase()}</span> : <Globe />}
            <span lang={selected.html} className="truncate text-white/70">{selected.label}</span>
          </span>
        ) : (
          <>
            <Globe />
            {selected.code ? selected.code.toUpperCase() : selected.label}
          </>
        )}
        <Chevron open={open} />
      </button>

      {shown && (
        <div
          ref={menuRef}
          popover="manual"
          inert={closing || undefined}
          data-closing={closing || undefined}
          data-align={align}
          onKeyDown={onMenuKey}
          className={menuPanelClass}
        >
          <div className="relative shrink-0 border-b border-white/[0.06]">
            <svg viewBox="0 0 16 16" className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/30" fill="none" aria-hidden="true">
              <path d="m10.5 10.5 3 3M12 7A5 5 0 1 1 2 7a5 5 0 0 1 10 0Z" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
            <input
              ref={filterRef}
              type="text"
              role="combobox"
              aria-label={label}
              aria-expanded="true"
              aria-autocomplete="list"
              aria-controls={`${id}-list`}
              aria-activedescendant={activeId}
              value={query}
              onChange={(event) => filter(event.target.value)}
              placeholder={label}
              maxLength={40}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="w-full bg-transparent py-2.5 pl-10 pr-3.5 text-sm font-medium text-white outline-none placeholder:text-white/30 [@media(pointer:coarse)]:text-base"
            />
          </div>

          <div
            ref={listRef}
            id={`${id}-list`}
            role="listbox"
            tabIndex={-1}
            aria-label={label}
            aria-activedescendant={activeId}
            className={`min-h-0 flex-1 overflow-y-auto overscroll-contain p-1 outline-none ${options.length ? "" : "hidden"}`}
          >
            {options.map((option, index) => {
              const on = option.code === selected.code;
              return (
                <div
                  key={optionId(option)}
                  id={optionId(option)}
                  role="option"
                  aria-selected={on}
                  onClick={() => choose(option.code)}
                  className={menuOptionClass(on, index === activeIndex)}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="flex w-6 shrink-0 font-mono text-[11px] font-bold text-white/45" aria-hidden="true">
                      {option.code ? option.code.toUpperCase() : <Globe />}
                    </span>
                    <span lang={option.html} className="shrink-0">{option.label}</span>
                    {option.english && option.english !== option.label && <span lang="en" className="truncate text-white/30">{option.english}</span>}
                  </span>
                  {on && <Check />}
                </div>
              );
            })}
          </div>

          {/* How many languages match: read out as the filter changes, shown when it is none. Numbers need no translation. */}
          <p role="status" className={options.length ? "sr-only" : "px-3.5 py-4 text-center font-mono text-xs text-white/40"}>
            {query ? `${options.length} / ${LOCALES.length + (inherit ? 1 : 0)}` : ""}
          </p>
        </div>
      )}
    </div>
  );
}
