"use client";

import { useEffect, useState } from "react";

/**
 * Network address + live player count in the store header. Polls the shop's
 * status endpoint on an interval so the count stays current, and lets a shopper
 * copy the address to join the server.
 */
// Group digits deterministically (e.g. 3184 -> "3,184") so the server and
// client render identical text - toLocaleString() varies by locale and breaks
// hydration.
const groupDigits = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

export default function StorefrontNetwork({ shopId, address, initialOnline = null }) {
  const [online, setOnline] = useState(initialOnline);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const res = await fetch(`/api/storefront/${shopId}/status`, { cache: "no-store" });
        const data = await res.json();
        if (alive) setOnline(typeof data.online === "number" ? data.online : null);
      } catch {
        // Keep the last known count on a transient failure.
      }
    };
    // If the server-side ping came back empty, try again right away instead of
    // waiting a full cycle; otherwise the count just refreshes on the interval.
    if (initialOnline === null) tick();
    const iv = setInterval(tick, 60000);
    return () => {
      alive = false;
      clearInterval(iv);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shopId]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address);
    } catch {
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="qs-net">
      {typeof online === "number" && (
        <span className="qs-players" title="Players online right now">
          <span className="qs-live-dot" />
          <b>{groupDigits(online)}</b>&nbsp;{online === 1 ? "player" : "players"} online
        </span>
      )}
      <button className="qs-ip" onClick={copy} title="Copy the server address">
        <span className="qs-ip-addr">{address}</span>
        <span className="qs-ip-tag">{copied ? "Copied!" : "Copy IP"}</span>
      </button>
    </div>
  );
}
