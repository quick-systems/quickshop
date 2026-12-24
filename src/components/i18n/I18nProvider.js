"use client";

import { createContext, use, useContext, useEffect, useMemo, useSyncExternalStore } from "react";

import { loadMessages } from "@/content/i18n";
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

/**
 * The dashboard's language: English, or another one whose words load on their own. The page waits for them: the server
 * renders with them, the browser keeps that HTML until they arrive, and a switch keeps the old language on screen.
 */
export function I18nProvider({ lang = "en", children }) {
  const loading = loadMessages(lang);
  const messages = loading ? use(loading) : null;
  const t = useMemo(() => createT(lang, messages), [lang, messages]);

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
