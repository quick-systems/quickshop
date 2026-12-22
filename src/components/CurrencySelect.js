"use client";

import { useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronDown, faCheck } from "@fortawesome/free-solid-svg-icons";
import { CURRENCIES } from "@/lib/currencies";
import { useT } from "@/components/i18n/I18nProvider";

let polishNames = null;

// The currency's name in the dashboard's language: English from the list, Polish from the browser's own names.
function currencyName(lang, currency) {
  if (lang !== "pl") return currency.label;
  try {
    polishNames ??= new Intl.DisplayNames(["pl-PL"], { type: "currency" });
    return polishNames.of(currency.code) ?? currency.label;
  } catch {
    return currency.label;
  }
}

export default function CurrencySelect({ value, onChange }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const selected = CURRENCIES.find((c) => c.code === value) ?? CURRENCIES[0];

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative w-full max-w-xs">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white outline-none transition-colors duration-200 hover:border-purple-500/40 focus:border-purple-500/60 focus-visible:ring-2 focus-visible:ring-purple-500/30"
      >
        <span className="flex items-center gap-2">
          <span className="font-mono font-bold">{selected.code}</span>
          <span className="text-white/40">{currencyName(t.lang, selected)}</span>
        </span>
        <FontAwesomeIcon
          icon={faChevronDown}
          className={`text-xs text-white/40 transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="absolute z-30 mt-2 max-h-64 w-full overflow-y-auto rounded-xl border border-white/10 bg-[#0d0d0f] p-1 shadow-2xl">
          {CURRENCIES.map((c) => (
            <button
              key={c.code}
              type="button"
              onClick={() => {
                onChange(c.code);
                setOpen(false);
              }}
              className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors duration-150 ${
                c.code === value
                  ? "bg-purple/15 text-white"
                  : "text-white/70 hover:bg-white/5 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2">
                <span className="font-mono font-bold">{c.code}</span>
                <span className="text-white/40">{currencyName(t.lang, c)}</span>
              </span>
              {c.code === value && <FontAwesomeIcon icon={faCheck} className="text-xs text-purple-500" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
