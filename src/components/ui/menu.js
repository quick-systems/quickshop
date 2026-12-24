"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { menuPosition } from "@/lib/menu-position";

// What the menus that open from a button share: the fade out, the place on the screen and the ways to leave.
const CLOSE_MS = 160;

/** Keeps the menu on the page for a moment after it closes, so it can fade out. */
export function usePresence(open) {
  const [closing, setClosing] = useState(false);
  const [was, setWas] = useState(open);
  if (was !== open) {
    setWas(open);
    setClosing(!open);
  }
  useEffect(() => {
    if (!closing) return undefined;
    const timer = setTimeout(() => setClosing(false), CLOSE_MS);
    return () => clearTimeout(timer);
  }, [closing]);
  return [open || closing, closing];
}

function viewport() {
  const view = window.visualViewport;
  if (!view) return { top: 0, left: 0, right: document.documentElement.clientWidth, bottom: window.innerHeight };
  return { top: view.offsetTop, left: view.offsetLeft, right: view.offsetLeft + view.width, bottom: view.offsetTop + view.height };
}

/** Puts the menu beside its button. False when the button is not on the screen. */
function placeMenu(button, menu, { width, height, wide, align, placement }) {
  const rect = button.getBoundingClientRect();
  const at = menuPosition({ button: rect, view: viewport(), width: wide ? Math.max(rect.width, width) : width, height, align, placement });
  if (!at) return false;
  menu.dataset.side = at.side;
  menu.style.width = `${at.width}px`;
  menu.style.maxHeight = `${at.maxHeight}px`;
  menu.style.left = `${at.left}px`;
  menu.style.top = `${at.side === "top" ? at.edge - menu.offsetHeight : at.edge}px`;
  return true;
}

/**
 * Opens the popover above everything and keeps it beside its button through scrolling, resizing and a header that
 * slides away. `wide` makes it at least as wide as the button. onHidden runs when the button leaves the screen.
 */
export function useMenuPlace({ shown, buttonRef, menuRef, onHidden, width, height, wide = false, align, placement }) {
  const hidden = useRef(onHidden);
  useLayoutEffect(() => {
    hidden.current = onHidden;
  });
  useLayoutEffect(() => {
    if (!shown) return undefined;
    const button = buttonRef.current;
    const menu = menuRef.current;
    const place = () => placeMenu(button, menu, { width, height, wide, align, placement });
    menu.showPopover?.();
    place();
    let frame = requestAnimationFrame(function follow() {
      if (place()) frame = requestAnimationFrame(follow);
      else hidden.current();
    });
    return () => cancelAnimationFrame(frame);
  }, [shown, buttonRef, menuRef, width, height, wide, align, placement]);
}

/** Closes the menu on a press outside of rootRef and on Escape, and gives the focus back to its button. */
export function useMenuLeave({ open, rootRef, buttonRef, onLeave }) {
  const leaving = useRef(onLeave);
  useLayoutEffect(() => {
    leaving.current = onLeave;
  });
  useLayoutEffect(() => {
    if (!open) return undefined;
    const button = buttonRef.current;
    const leave = () => {
      leaving.current();
      button?.focus({ preventScroll: true });
    };
    const onPointer = (event) => {
      if (rootRef.current?.contains(event.target)) return;
      leave();
      // A press on something that takes no focus would leave it nowhere.
      setTimeout(() => {
        if (document.activeElement === document.body) button?.focus({ preventScroll: true });
      });
    };
    // Caught before the menus and dialogs around this one, which close on Escape too.
    const onEscape = (event) => {
      if (event.key !== "Escape" || event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      leave();
    };
    // A press inside a frame, such as the demo store, never reaches this page: it only takes the focus away.
    const onBlur = () => {
      if (document.activeElement?.tagName === "IFRAME") leaving.current();
    };
    document.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("keydown", onEscape, true);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("keydown", onEscape, true);
      window.removeEventListener("blur", onBlur);
    };
  }, [open, rootRef, buttonRef]);
}

export const menuPanelClass =
  "qs-menu fixed inset-auto m-0 flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0d0d0f] p-0 text-left text-white shadow-2xl shadow-black/60";

/** One row of a menu: `on` is the chosen one, `active` the one the keyboard is on. */
export const menuOptionClass = (on, active) =>
  `flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm transition-colors duration-150 [@media(pointer:coarse)]:py-2.5 ${
    on ? "text-white" : "text-white/70 hover:text-white"
  } ${active ? "bg-purple-500/20 text-white" : on ? "bg-purple-500/10" : "hover:bg-white/5"}`;

export function Chevron({ open }) {
  return (
    <svg viewBox="0 0 12 12" className={`h-2.5 w-2.5 shrink-0 text-white/40 transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden="true">
      <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Check() {
  return (
    <svg viewBox="0 0 12 12" className="h-3 w-3 shrink-0 text-purple-400" aria-hidden="true">
      <path d="M2.5 6.2 5 8.6l4.5-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
