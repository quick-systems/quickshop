"use client";

// A namespace import: the storefront page is also loaded by tests with a minimal react stand-in, where only
// the components that run need the hooks.
import * as React from "react";

import { dismissKey, inWindow } from "@/lib/store-widgets";
import { storefrontStrings } from "@/lib/storefront-i18n";

const LINK_REL = "noopener noreferrer nofollow ugc";

/**
 * The announcement bar at the top of the store. The server renders it only inside its schedule; the page
 * may be served from a cache, so the browser checks the window again. A dismissal is remembered per shop
 * and text, so a new announcement shows again.
 */
export default function AnnouncementBar({ shopId, announcement, locale = "en", preview = false }) {
  const t = storefrontStrings(locale);
  const [hidden, setHidden] = React.useState(false);
  const key = dismissKey(shopId, announcement);

  React.useEffect(() => {
    if (preview) return;
    let dismissed = false;
    try {
      dismissed = announcement.dismissible && localStorage.getItem(key) === "1";
    } catch {}
    // Reading the browser's storage and clock happens after hydration, so the server markup stays the same.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (dismissed || !inWindow(announcement, new Date())) setHidden(true);
  }, [key, announcement, preview]);

  if (hidden) return null;

  const dismiss = () => {
    setHidden(true);
    if (preview) return;
    try {
      localStorage.setItem(key, "1");
    } catch {}
  };

  return (
    <div className="qs-announce" data-tone={announcement.tone} role="region" aria-label={t("announcement")}>
      <span className="qs-announce-text">{announcement.text}</span>
      {announcement.link ? (
        <a className="qs-announce-link" href={announcement.link} target="_blank" rel={LINK_REL}>
          {announcement.linkLabel || t("learnMore")}
        </a>
      ) : null}
      {announcement.dismissible ? (
        <button type="button" className="qs-announce-close" onClick={dismiss} aria-label={t("dismissAnnouncement")}>
          <span aria-hidden="true">&times;</span>
        </button>
      ) : null}
    </div>
  );
}
