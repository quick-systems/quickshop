"use client";

import { COOKIE_NOTICE } from "@/content/cookie-notice";
import { COOKIE_CHOICE_EVENT, clearCookieChoice } from "@/lib/cookie-choice";

export default function CookieSettingsButton({ lang }) {
  const reopen = () => {
    clearCookieChoice(window.localStorage);
    window.dispatchEvent(new Event(COOKIE_CHOICE_EVENT));
  };
  return (
    <button
      type="button"
      onClick={reopen}
      className="cursor-pointer rounded-xl border border-white/10 bg-[#0d0d0f] px-5 py-2.5 text-sm font-bold text-white/80 duration-200 hover:border-purple-500/40 hover:text-white"
    >
      {(COOKIE_NOTICE[lang] ?? COOKIE_NOTICE.en).settings}
    </button>
  );
}
