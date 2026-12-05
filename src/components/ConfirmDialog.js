"use client";

import { useEffect, useId, useRef } from "react";

export default function ConfirmDialog({ open, title, children, confirmLabel = "Confirm", cancelLabel = "Cancel", danger = false, busy = false, onConfirm, onCancel }) {
  const titleId = useId();
  const bodyId = useId();
  const confirmRef = useRef(null);
  const panelRef = useRef(null);
  const returnTo = useRef(null);
  const latest = useRef({ busy, onCancel });

  useEffect(() => {
    latest.current = { busy, onCancel };
  }, [busy, onCancel]);

  useEffect(() => {
    if (!open) return;
    returnTo.current = document.activeElement;
    const frame = requestAnimationFrame(() => confirmRef.current?.focus());
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event) => {
      if (event.key === "Escape" && !latest.current.busy) {
        event.preventDefault();
        latest.current.onCancel?.();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = [...panelRef.current.querySelectorAll("button:not([disabled]), a[href], input:not([disabled]), select, textarea")];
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
  }, [open]);

  if (!open) return null;

  return (
    <div className="qs-fade fixed inset-0 z-[9998] flex items-end justify-center bg-black/70 p-4 backdrop-blur-md sm:items-center" onClick={() => !busy && onCancel?.()}>
      <div
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        onClick={(event) => event.stopPropagation()}
        className="qs-pop w-full max-w-md rounded-2xl border border-white/10 bg-[#0d0d0f] p-6 shadow-2xl"
      >
        <h2 id={titleId} className="text-lg font-bold text-white">
          {title}
        </h2>
        <div id={bodyId} className="mt-2 text-sm font-medium text-white/60">
          {children}
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="cursor-pointer rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 outline-none transition-colors duration-200 hover:border-white/25 hover:text-white focus-visible:ring-2 focus-visible:ring-purple-500/60 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`cursor-pointer rounded-xl px-4 py-2 text-sm font-bold text-white outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d0d0f] disabled:cursor-not-allowed disabled:opacity-60 ${
              danger ? "bg-red-500 hover:bg-red-600 focus-visible:ring-red-400" : "bg-purple hover:bg-purple-500 focus-visible:ring-purple-400"
            }`}
          >
            {busy ? "Working..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
