"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { focusRing } from "@/components/dash/ui";
import { HOME_LANG_COOKIE, HOME_LANG_LABELS, HOME_LANG_MAX_AGE, HOME_LANGS } from "@/lib/home-lang";

function saveLang(lang) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${HOME_LANG_COOKIE}=${lang}; Path=/; Max-Age=${HOME_LANG_MAX_AGE}; SameSite=Lax${secure}`;
}

/**
 * The homepage's language, one of the 19 store languages, each named in itself: saves the choice and renders the
 * page again in it. Narrow enough for a 320px phone: a long name is cut short, the select never grows past 9.5rem.
 */
export default function LanguageSelect({ value, label, className = "" }) {
  const router = useRouter();
  const [picked, setPicked] = useState(null);
  const [pending, startTransition] = useTransition();
  const current = picked ?? value;

  const choose = (lang) => {
    if (lang === current || !HOME_LANGS.includes(lang)) return;
    saveLang(lang);
    setPicked(lang);
    startTransition(() => router.refresh());
  };

  return (
    <label className={`relative inline-flex shrink-0 items-center ${className}`}>
      <span className="sr-only">{label}</span>
      <select
        value={current}
        onChange={(event) => choose(event.target.value)}
        aria-busy={pending || undefined}
        style={{ colorScheme: "dark" }}
        className={`h-9 max-w-[8.5rem] cursor-pointer appearance-none truncate rounded-lg bg-white/[0.04] py-0 pl-3 pr-8 text-[13px] font-semibold text-white ring-1 ring-white/[0.08] transition-colors duration-200 hover:bg-white/[0.07] sm:max-w-[9.5rem] ${focusRing}`}
      >
        {HOME_LANGS.map((lang) => (
          <option key={lang} value={lang} lang={lang} className="bg-[#0d0d0f] text-white">
            {HOME_LANG_LABELS[lang]}
          </option>
        ))}
      </select>
      <svg aria-hidden="true" viewBox="0 0 16 16" className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-white/50">
        <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </label>
  );
}
