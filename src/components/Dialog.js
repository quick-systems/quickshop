"use client";

import { useEffect, useRef } from "react";

const FOCUSABLE = "button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";

export default function Dialog({ open, onClose, busy = false, role = "dialog", labelledBy, describedBy, initialFocus, className = "max-w-md", children }) {
  const panelRef = useRef(null);
  const returnTo = useRef(null);
  const latest = useRef({ busy, onClose });

  useEffect(() => {
    latest.current = { busy, onClose };
  }, [busy, onClose]);

  useEffect(() => {
    if (!open) return;
    returnTo.current = document.activeElement;
    const frame = requestAnimationFrame(() => {
      const target = initialFocus?.current ?? panelRef.current?.querySelector(FOCUSABLE);
      target?.focus();
    });
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event) => {
      if (event.key === "Escape" && !latest.current.busy) {
        event.preventDefault();
        latest.current.onClose?.();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = [...panelRef.current.querySelectorAll(FOCUSABLE)];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      if (returnTo.current && typeof returnTo.current.focus === "function") returnTo.current.focus();
    };
  }, [open, initialFocus]);

  if (!open) return null;

  return (
    <div className="qs-fade fixed inset-0 z-[9998] flex items-end justify-center bg-black/70 p-4 backdrop-blur-md sm:items-center" onClick={() => !busy && onClose?.()}>
      <div
        ref={panelRef}
        role={role}
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        onClick={(event) => event.stopPropagation()}
        className={`qs-pop max-h-[calc(100dvh-2rem)] w-full overflow-y-auto rounded-2xl border border-white/10 bg-[#0d0d0f] p-6 shadow-2xl ${className}`}
      >
        {children}
      </div>
    </div>
  );
}
