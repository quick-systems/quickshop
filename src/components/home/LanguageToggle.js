"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { focusRing } from "@/components/dash/ui";
import { HOME_LANG_COOKIE, HOME_LANG_MAX_AGE, PANEL_LANG_LABELS, PANEL_LANGS } from "@/lib/home-lang";

function saveLang(lang) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${HOME_LANG_COOKIE}=${lang}; Path=/; Max-Age=${HOME_LANG_MAX_AGE}; SameSite=Lax${secure}`;
}

/** EN / PL for the dashboard, which speaks only those two: saves the choice and renders the page again in it. */
export default function LanguageToggle({ value, label, className = "" }) {
  const router = useRouter();
  const [picked, setPicked] = useState(null);
  const [pending, startTransition] = useTransition();
  const current = picked ?? value;

  const choose = (lang) => {
    if (lang === current) return;
    saveLang(lang);
    setPicked(lang);
    startTransition(() => router.refresh());
  };

  return (
    <div role="radiogroup" aria-label={label} aria-busy={pending || undefined} className={`relative inline-flex items-center rounded-lg bg-white/[0.04] p-0.5 ring-1 ring-white/[0.08] ${className}`}>
      {PANEL_LANGS.map((lang) => (
        <button
          key={lang}
          type="button"
          role="radio"
          lang={lang}
          aria-checked={current === lang}
          aria-label={PANEL_LANG_LABELS[lang]}
          title={PANEL_LANG_LABELS[lang]}
          onClick={() => choose(lang)}
          className={`relative h-8 min-w-9 cursor-pointer rounded-md px-2 font-mono before:absolute before:-inset-x-0.5 before:-inset-y-1 before:content-[''] text-[11px] font-bold uppercase tracking-wider transition-colors duration-200 ${
            current === lang ? "bg-white/[0.12] text-white" : "text-white/45 hover:text-white"
          } ${focusRing}`}
        >
          {lang}
        </button>
      ))}
    </div>
  );
}
