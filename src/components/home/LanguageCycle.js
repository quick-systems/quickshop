"use client";

import { useEffect, useRef, useState } from "react";

/** The storefront's own "Add to cart" button in every store language, one after another. */
export default function LanguageCycle({ languages }) {
  const [index, setIndex] = useState(0);
  const ref = useRef(null);
  const count = languages.length;

  useEffect(() => {
    const node = ref.current;
    if (!node || count < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    let timer = 0;
    const observer = new IntersectionObserver(([entry]) => {
      window.clearInterval(timer);
      if (entry.isIntersecting) timer = window.setInterval(() => setIndex((value) => (value + 1) % count), 1700);
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
      window.clearInterval(timer);
    };
  }, [count]);

  const current = languages[index] ?? languages[0];
  if (!current) return null;

  return (
    <div ref={ref} className="flex flex-col gap-6 sm:flex-row sm:items-center">
      <div className="relative flex h-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0b0b0f] px-6 sm:w-64">
        <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_120%,rgba(147,51,234,0.35),transparent_70%)]" />
        <div key={current.code} className="qs-state-in relative flex flex-col items-center gap-2">
          <span lang={current.html} className="inline-flex h-10 items-center rounded-xl bg-[#611aa8] px-5 text-sm font-bold text-white shadow-[0_10px_30px_-10px_rgba(147,51,234,0.9)]">
            {current.text}
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">{current.label}</span>
        </div>
      </div>
      <ul className="flex flex-wrap gap-1.5" aria-label="Storefront languages">
        {languages.map((language, i) => (
          <li key={language.code}>
            <button
              type="button"
              onClick={() => setIndex(i)}
              aria-pressed={i === index}
              lang={language.html}
              className={`qs-press cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors duration-300 outline-none focus-visible:ring-2 focus-visible:ring-purple-500/60 ${
                i === index ? "border-purple-400/50 bg-purple-500/15 text-white" : "border-white/[0.08] bg-white/[0.02] text-white/50 hover:border-white/20 hover:text-white"
              }`}
            >
              {language.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
