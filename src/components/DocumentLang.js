"use client";

import { useEffect } from "react";

import { PAGE_LANG_SELECTOR } from "@/components/CookieConsent";

/**
 * Keeps <html lang> on the language of the page under it. The server sets it for the page a
 * visit opens on; the root layout stays mounted when the app moves to another page or the docs
 * switch language, so after that the page's own lang wrapper (the one the cookie banner reads)
 * decides. A page with no wrapper is English.
 */
export default function DocumentLang() {
  useEffect(() => {
    let frame = 0;
    const sync = () => {
      frame = 0;
      const lang = document.body?.querySelector(PAGE_LANG_SELECTOR)?.getAttribute("lang") || "en";
      if (document.documentElement.lang !== lang) document.documentElement.lang = lang;
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(sync);
    };
    sync();
    const observer = new MutationObserver(queue);
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["lang"] });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}
