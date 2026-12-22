"use client";

import { useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronDown, faCheck } from "@fortawesome/free-solid-svg-icons";
import { LOCALES, localeInfo } from "@/lib/locales";
import { useT } from "@/components/i18n/I18nProvider";

export default function LanguageSelect({ value, onChange, label: labelProp }) {
  const t = useT();
  const label = labelProp ?? t("Store language");
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const selected = localeInfo(value);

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
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${selected.label}`}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white outline-none transition-colors duration-200 hover:border-purple-500/40 focus:border-purple-500/60 focus-visible:ring-2 focus-visible:ring-purple-500/30"
      >
        <span className="flex items-center gap-2">
          <span className="font-mono font-bold uppercase">{selected.code}</span>
          <span className="text-white/70">{selected.label}</span>
        </span>
        <FontAwesomeIcon icon={faChevronDown} className={`text-xs text-white/40 transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div role="listbox" aria-label={label} className="absolute z-30 mt-2 max-h-72 w-full overflow-y-auto rounded-xl border border-white/10 bg-[#0d0d0f] p-1 shadow-2xl">
          {LOCALES.map((locale) => (
            <button
              key={locale.code}
              type="button"
              role="option"
              aria-selected={locale.code === selected.code}
              lang={locale.html}
              data-lang-ignore
              onClick={() => {
                onChange(locale.code);
                setOpen(false);
              }}
              className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors duration-150 ${
                locale.code === selected.code ? "bg-purple/15 text-white" : "text-white/70 hover:bg-white/5 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2">
                <span className="w-6 font-mono font-bold uppercase">{locale.code}</span>
                <span>{locale.label}</span>
                {locale.code !== "en" && <span className="text-white/30">{locale.english}</span>}
              </span>
              {locale.code === selected.code && <FontAwesomeIcon icon={faCheck} className="text-xs text-purple-500" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
