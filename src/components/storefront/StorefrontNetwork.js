"use client";

import { useEffect, useState } from "react";

import { storefrontStrings } from "@/lib/storefront-i18n";

const groupDigits = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

// The server address section: live player count, the address to copy and, when the owner set one, a button
// to join their Discord. The community widget lives here instead of a section of its own.
export default function StorefrontNetwork({ shopId, address, discord = null, ping = true, initialOnline = null, preview = false, locale = "en" }) {
  const t = storefrontStrings(locale);
  const [online, setOnline] = useState(initialOnline);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (preview || !ping) return undefined;
    let alive = true;
    const tick = async () => {
      try {
        const res = await fetch(`/api/storefront/${shopId}/status`, { cache: "no-store" });
        const data = await res.json();
        if (alive) setOnline(typeof data.online === "number" ? data.online : null);
      } catch {
      }
    };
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
        <span className="qs-players" title={t("playersTitle")}>
          <span className="qs-live-dot" />
          <b>{groupDigits(online)}</b>&nbsp;{t("playersOnline", { count: online })}
        </span>
      )}
      {address ? (
        <button className="qs-ip" onClick={copy} title={t("copyTitle")}>
          <span className="qs-ip-addr">{address}</span>
          <span className="qs-ip-tag">{copied ? t("copied") : t("copyIp")}</span>
        </button>
      ) : null}
      {discord ? (
        <a className="qs-discord" href={discord} target="_blank" rel="noopener noreferrer nofollow">
          {t("joinDiscord")}
        </a>
      ) : null}
    </div>
  );
}
