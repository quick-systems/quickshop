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
function pageLang() {
  const tagged = document.body?.querySelector("[lang]:not([data-cookie-banner])");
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

function CookieChoice({ version }) {
  const { ready, choice, choose } = useCookieChoice(version);
  const lang = usePageLang();
  if (!ready || choice) return null;
  const t = TEXT[lang];

  return (
    <div role="dialog" aria-label={t.label} lang={lang} data-cookie-banner="" className="fixed inset-x-4 bottom-4 z-[9998] mx-auto max-w-md rounded-2xl border border-white/10 bg-[#0d0d0f] p-4 shadow-2xl">
      <p className="text-sm font-medium text-white/70">
        {t.before}
        <a href={`/cookies?lang=${lang}`} className={linkClass}>
          {t.link}
        </a>
        {t.after}
      </p>
      <div className="mt-3 flex flex-wrap justify-end gap-2">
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
