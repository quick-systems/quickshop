// Helpers for the demo storefront the homepage shows in same-origin iframes
// (/shop/theme-preview/showcase/...). The page can read and restyle the frame's
// document: nothing here talks to the server or saves anything.

const THEME = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const PALETTE = /^[a-z0-9][a-z0-9-]{0,23}$/;

export const SHOWCASE_PATH = "/shop/theme-preview/showcase";

export const DESKTOP = Object.freeze({ width: 1440, height: 900 });
export const PHONE = Object.freeze({ width: 390, height: 844 });

export function showcasePath(locale, themeId, palette = null) {
  if (typeof themeId !== "string" || !THEME.test(themeId)) return null;
  const base = `${SHOWCASE_PATH}/${locale}/${themeId}`;
  return typeof palette === "string" && palette !== "default" && PALETTE.test(palette) ? `${base}/${palette}` : base;
}

/** The frame's window, document and storefront root, once it has loaded. */
export function storeOf(frame) {
  try {
    const win = frame?.contentWindow;
    const doc = win?.document;
    const root = doc?.querySelector(".qs-store");
    return root ? { win, doc, root } : null;
  } catch {
    return null;
  }
}

/** True while the cart drawer or a dialog is open inside the store. */
export function storeBusy(store) {
  try {
    return Boolean(store?.doc.querySelector(".qs-drawer-wrap, .qs-overlay"));
  } catch {
    return false;
  }
}

export function storeScrollMax(store) {
  try {
    const element = store.doc.scrollingElement ?? store.doc.documentElement;
    return Math.max(0, element.scrollHeight - store.win.innerHeight);
  } catch {
    return 0;
  }
}

export function scrollStore(store, top) {
  try {
    store.win.scrollTo({ top, left: 0, behavior: "instant" });
  } catch {
    // The frame went away between frames.
  }
}

// Wheel turns over a frame move the page instead, eased so a notched mouse wheel
// does not jump. One shared animation, so several frames never fight.
let target = null;
let frame = 0;

function settle() {
  if (target === null) {
    frame = 0;
    return;
  }
  const current = window.scrollY;
  const gap = target - current;
  if (Math.abs(gap) < 0.6) {
    window.scrollTo({ top: target, behavior: "instant" });
    target = null;
    frame = 0;
    return;
  }
  window.scrollTo({ top: current + gap * 0.24, behavior: "instant" });
  frame = requestAnimationFrame(settle);
}

function scrollPage(delta) {
  const limit = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  target = Math.min(limit, Math.max(0, (target ?? window.scrollY) + delta));
  if (!frame) frame = requestAnimationFrame(settle);
}

if (typeof window !== "undefined") {
  // Any wheel or touch on the page itself hands control back to the browser.
  const release = () => {
    target = null;
  };
  window.addEventListener("wheel", release, { passive: true });
  window.addEventListener("touchstart", release, { passive: true });
  window.addEventListener("keydown", release);
}

/**
 * Opens the store's links in a new tab instead of inside the frame and, with
 * forwardWheel, scrolls the page when the wheel turns over the store.
 */
export function wireStore(store, { forwardWheel = false } = {}) {
  const { win, doc } = store;
  const onClick = (event) => {
    const link = event.target?.closest?.("a[href]");
    if (!link || link.target === "_blank") return;
    event.preventDefault();
    window.open(link.href, "_blank", "noopener,noreferrer");
  };
  const onWheel = (event) => {
    if (event.ctrlKey || Math.abs(event.deltaY) < Math.abs(event.deltaX)) return;
    if (event.target?.closest?.(".qs-drawer, .qs-modal")) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? window.innerHeight : 1;
    scrollPage(event.deltaY * unit);
  };
  try {
    doc.addEventListener("click", onClick, true);
    if (forwardWheel) win.addEventListener("wheel", onWheel, { passive: false });
  } catch {
    return () => {};
  }
  return () => {
    try {
      doc.removeEventListener("click", onClick, true);
      win.removeEventListener("wheel", onWheel);
    } catch {
      // Already unloaded.
    }
  };
}
