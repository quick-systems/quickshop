"use client";

import { useEffect, useRef, useState } from "react";

import StorefrontMotd from "@/components/storefront/StorefrontMotd";
import { renderStorefront } from "@/components/storefront/StorefrontView";
import { previewDetail } from "@/lib/theme-preview";

const MESSAGE = "qs-theme-preview";
const STATUS = "qs-theme-preview-status";
const READY = "qs-theme-preview-ready";

function tellParent(message) {
  if (window.parent === window) return;
  window.parent.postMessage(message, window.location.origin);
}

// Draft previews post a whole theme; shop look previews (previewUrl) post only the shop's
// own settings, and the server layers them on the installed theme.
export default function ThemePreviewFrame({ draftId, previewUrl = null, initialLook, sample, view = "home" }) {
  const [look, setLook] = useState(initialLook);
  const sequence = useRef(0);
  const controller = useRef(null);

  const url = previewUrl ?? (draftId ? `/api/theme-drafts/${encodeURIComponent(draftId)}/preview` : null);

  useEffect(() => {
    if (!url) return undefined;
    const onMessage = async (event) => {
      if (event.origin !== window.location.origin || event.source !== window.parent || window.parent === window) return;
      const message = event.data;
      if (!message || message.type !== MESSAGE) return;
      if (previewUrl ? !Object.hasOwn(message, "appearance") : !message.theme || typeof message.theme !== "object") return;
      const palette = typeof message.palette === "string" ? message.palette : null;
      const current = ++sequence.current;
      controller.current?.abort();
      controller.current = new AbortController();
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(previewUrl ? { appearance: message.appearance ?? null, palette } : { theme: message.theme, palette }),
          signal: controller.current.signal,
        });
        const data = await res.json().catch(() => ({}));
        if (current !== sequence.current) return;
        if (res.ok && data.look) {
          setLook(data.look);
          tellParent({ type: STATUS, ok: true });
        } else {
          tellParent({ type: STATUS, ok: false, message: typeof data.message === "string" ? data.message : "Preview failed" });
        }
      } catch (error) {
        if (error?.name !== "AbortError") tellParent({ type: STATUS, ok: false, message: "Preview failed" });
      }
    };
    window.addEventListener("message", onMessage);
    tellParent({ type: READY });
    return () => {
      window.removeEventListener("message", onMessage);
      controller.current?.abort();
    };
  }, [url, previewUrl]);

  return renderStorefront({
    look,
    shop: sample.shop,
    products: sample.products,
    categories: sample.categories,
    topBuyers: sample.topBuyers,
    players: sample.players,
    motd: sample.motd ? <StorefrontMotd key="motd" motd={sample.motd} /> : null,
    preview: true,
    ...(view === "product" ? { home: "#", detail: previewDetail(sample) } : {}),
  });
}
