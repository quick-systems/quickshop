"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowUpRightFromSquare, faXmark } from "@fortawesome/free-solid-svg-icons";

import { focusRing } from "@/components/dash/ui";
import { storeOf, wireStore } from "@/components/home/store-frame";

/**
 * The demo storefront in a same-origin iframe, laid out at a virtual viewport
 * (width x height) and scaled to fit. onStore gets the frame's document once it
 * has loaded, so the page can scroll or restyle it.
 */
export function StoreFrame({ src, title, width, height, scale = 1, interactive = true, forwardWheel = false, onStore, className = "", style }) {
  const ref = useRef(null);
  const unwire = useRef(null);
  const handler = useRef(onStore);
  const wheel = useRef(forwardWheel);

  useEffect(() => {
    handler.current = onStore;
    wheel.current = forwardWheel;
  });

  const attach = () => {
    unwire.current?.();
    unwire.current = null;
    const store = storeOf(ref.current);
    if (store) unwire.current = wireStore(store, { forwardWheel: wheel.current });
    handler.current?.(store);
  };

  useEffect(() => {
    // The frame may have finished loading before React attached onLoad.
    if (storeOf(ref.current)) attach();
    return () => unwire.current?.();
  }, []);

  useEffect(() => {
    const store = storeOf(ref.current);
    if (!store) return;
    unwire.current?.();
    unwire.current = wireStore(store, { forwardWheel });
  }, [forwardWheel]);

  return (
    <iframe
      ref={ref}
      src={src}
      title={title}
      onLoad={attach}
      tabIndex={interactive ? 0 : -1}
      aria-hidden={interactive ? undefined : true}
      className={`absolute left-0 top-0 block border-0 bg-transparent ${className}`}
      style={{
        width,
        height,
        transform: scale === 1 ? undefined : `scale(${scale})`,
        transformOrigin: "0 0",
        pointerEvents: interactive ? "auto" : "none",
        ...style,
      }}
    />
  );
}

const subscribeNothing = () => () => {};

/** The demo store full screen, interactive at the real viewport size. */
export function StoreViewer({ open, onClose, src, title, closeLabel, newTabLabel }) {
  const closeRef = useRef(null);
  const mounted = useSyncExternalStore(subscribeNothing, () => true, () => false);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, [open, onClose]);

  if (!mounted || !open || !src) return null;

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={title} className="qs-viewer fixed inset-0 z-[90] flex flex-col bg-black/80 backdrop-blur-md sm:p-6">
      <div className="qs-viewer-panel relative mx-auto flex h-full w-full max-w-[1400px] flex-col overflow-hidden bg-[#0b0b0e] sm:rounded-2xl sm:border sm:border-white/10 sm:shadow-[0_40px_120px_-30px_rgba(0,0,0,0.9)]">
        <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-white/[0.07] px-3 sm:px-4">
          <p className="truncate font-mono text-[11px] uppercase tracking-[0.16em] text-white/45">{title}</p>
          <div className="flex items-center gap-1">
            <a
              href={src}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={newTabLabel}
              className={`flex h-9 w-9 items-center justify-center rounded-lg text-white/55 transition-colors hover:bg-white/[0.06] hover:text-white ${focusRing}`}
            >
              <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-[13px]" aria-hidden="true" />
            </a>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-white/70 transition-colors hover:bg-white/[0.06] hover:text-white ${focusRing}`}
            >
              <FontAwesomeIcon icon={faXmark} className="text-[15px]" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="relative min-h-0 flex-1">
          <iframe
            src={src}
            title={title}
            className="absolute inset-0 h-full w-full border-0"
            onLoad={(event) => {
              const store = storeOf(event.currentTarget);
              if (store) wireStore(store);
            }}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}
