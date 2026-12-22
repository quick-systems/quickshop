"use client";

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from "react";

import { PL_MESSAGES } from "@/content/i18n/pl";
import { createT, englishT } from "@/lib/i18n";

const I18nContext = createContext(null);

// The dashboard's language for components rendered outside the provider's tree (portals, toasts).
let active = englishT;
const listeners = new Set();

function publish(next) {
  active = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The dashboard's language: English, or Polish from the bundled messages. Same useT shape as quickpay's. */
export function I18nProvider({ lang = "en", children }) {
  const t = useMemo(() => createT(lang, lang === "pl" ? PL_MESSAGES : null), [lang]);

  useEffect(() => {
    publish(t);
    return () => publish(englishT);
  }, [t]);

  return <I18nContext.Provider value={t}>{children}</I18nContext.Provider>;
}

export function useT() {
  const scoped = useContext(I18nContext);
  const global = useSyncExternalStore(subscribe, () => active, () => englishT);
  return scoped ?? global;
}
