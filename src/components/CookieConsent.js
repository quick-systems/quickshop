"use client";

import { useSelectedLayoutSegments } from "next/navigation";
import { useEffect, useState } from "react";

import { focusRing, primaryButton } from "@/components/dash/ui";
import { useCookieChoice } from "@/components/legal/useCookieChoice";

const linkClass = `rounded font-bold text-purple-500 transition-colors duration-200 hover:text-white ${focusRing}`;

const TEXT = {
  en: {
    label: "Cookie choice",
    before: "We use essential cookies to keep you signed in. With your consent we also use Vercel Analytics to count visits. Nothing is loaded for analytics until you accept. See the ",
    link: "cookie policy",
    after: ".",
    reject: "Reject analytics",
    accept: "Accept analytics",
  },
  pl: {
    label: "Wybór plików cookie",
    before: "Używamy niezbędnych plików cookie, żeby logowanie działało. Za twoją zgodą używamy też Vercel Analytics do liczenia odwiedzin. Dopóki nie zaakceptujesz, nic nie jest ładowane na potrzeby analityki. Zobacz ",
    link: "politykę cookies",
    after: ".",
    reject: "Odrzuć analitykę",
    accept: "Akceptuj analitykę",
  },
};

// The banner speaks the language of the page under it: the homepage and the legal documents
// set lang on their wrapper, and a storefront sets its store language. Everything else is English.
// A store preview or a language's own name inside the dashboard carries data-lang-ignore: it is not
// the page's language.
export const PAGE_LANG_SELECTOR = "[lang]:not([data-cookie-banner]):not([data-lang-ignore]):not([data-lang-ignore] *)";

function pageLang() {
  const tagged = document.body?.querySelector(PAGE_LANG_SELECTOR);
  return tagged?.getAttribute("lang")?.toLowerCase().startsWith("pl") ? "pl" : "en";
}

function usePageLang() {
  const [lang, setLang] = useState("en");
  useEffect(() => {
    const update = () => setLang(pageLang());
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["lang"] });
    return () => observer.disconnect();
  }, []);
  return lang;
}

export default function CookieConsent({ version = null }) {
  const [first, second] = useSelectedLayoutSegments();
  if (first === "admin" || (first === "shop" && second === "theme-preview")) return null;
  return <CookieChoice version={version} />;
}

// While the banner is up it keeps its height, plus its offset and a gap, in --qs-consent-h on <html>:
// pages leave that much room at their end and lift their own bottom controls above it (globals.css,
// the storefront CSS). Hidden under an open modal it measures 0, so nothing is held back then.
function useReservedSpace(node) {
  useEffect(() => {
    if (!node) return;
    const root = document.documentElement;
    const publish = () => {
      const height = node.getBoundingClientRect().height;
      root.style.setProperty("--qs-consent-h", height ? `${Math.ceil(height + 24)}px` : "0px");
    };
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(node);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--qs-consent-h");
    };
  }, [node]);
}

function CookieChoice({ version }) {
  const { ready, choice, choose } = useCookieChoice(version);
  const lang = usePageLang();
  const [node, setNode] = useState(null);
  useReservedSpace(ready && !choice ? node : null);
  if (!ready || choice) return null;
  const t = TEXT[lang];

  // Bottom left on wider screens, clear of the centred content and of the cart button on the right; full
  // width on phones, above the safe area, scrolling inside itself on very short screens.
  return (
    <div
      ref={setNode}
      role="region"
      aria-label={t.label}
      lang={lang}
      data-cookie-banner=""
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[9998] max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain rounded-2xl border border-white/10 bg-[#0d0d0f] p-4 shadow-2xl sm:inset-x-auto sm:left-4 sm:bottom-[max(1rem,env(safe-area-inset-bottom))] sm:w-[26rem] [@media(max-height:480px)]:p-3"
    >
      <p className="text-sm font-medium text-white/70 [@media(max-height:480px)]:text-xs">
        {t.before}
        <a href={`/cookies?lang=${lang}`} className={linkClass}>
          {t.link}
        </a>
        {t.after}
      </p>
      <div className="mt-3 flex flex-wrap justify-end gap-2 [@media(max-height:480px)]:mt-2">
        <button type="button" onClick={() => choose(false)} className={`${primaryButton} qs-press`}>
          {t.reject}
        </button>
        <button type="button" onClick={() => choose(true)} className={`${primaryButton} qs-press`}>
          {t.accept}
        </button>
      </div>
    </div>
  );
}
