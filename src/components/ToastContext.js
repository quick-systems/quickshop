"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";

const ToastContext = createContext(null);

let nextId = 0;

/**
 * Non-blocking toasts, stacked bottom-right.
 *
 * Use this for transient feedback ("Copied", "Saved") rather than the modal
 * popup, which covers the page and steals clicks. Each toast slides in, runs a
 * timer bar, then slides out; several can stack.
 */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    setToasts((list) => list.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    // Remove after the slide-out transition.
    const timer = setTimeout(() => {
      setToasts((list) => list.filter((t) => t.id !== id));
      timers.current.delete(id);
    }, 250);
    timers.current.set(`out-${id}`, timer);
  }, []);

  const toast = useCallback(
    (title, message = "", { type = "info", duration = 3200 } = {}) => {
      const id = ++nextId;
      setToasts((list) => [...list, { id, title, message, type, duration, leaving: false }]);
      const timer = setTimeout(() => dismiss(id), duration);
      timers.current.set(id, timer);
      return id;
    },
    [dismiss]
  );

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[9998] flex w-full max-w-xs flex-col gap-2">
        {toasts.map((t) => (
          <Toast key={t.id} toast={t} onClose={() => dismiss(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function Toast({ toast, onClose }) {
  const accent =
    toast.type === "error" ? "#f87171" : toast.type === "success" ? "#a855f7" : "#a855f7";

  return (
    <div
      className={`pointer-events-auto overflow-hidden rounded-xl border border-white/10 bg-[#0d0d0f] shadow-2xl transition-all duration-250 ease-out ${
        toast.leaving ? "translate-x-4 opacity-0" : "translate-x-0 opacity-100"
      }`}
      style={{ animation: toast.leaving ? undefined : "toastIn 0.25s cubic-bezier(0.16,1,0.3,1)" }}
      role="status"
    >
      <div className="flex items-start gap-3 p-4">
        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: accent }} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-white">{toast.title}</p>
          {toast.message && <p className="mt-0.5 text-xs font-medium text-white/50">{toast.message}</p>}
        </div>
        <button
          onClick={onClose}
          aria-label="Dismiss"
          className="shrink-0 cursor-pointer text-white/30 transition-colors duration-200 hover:text-white"
        >
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5">
            <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" />
          </svg>
        </button>
      </div>
      {/* Timer bar drains left to right; when it empties the toast slides out. */}
      <div className="h-0.5 w-full bg-white/5">
        <div
          className="h-full origin-left"
          style={{
            background: accent,
            animation: `toastBar ${toast.duration}ms linear forwards`,
          }}
        />
      </div>
    </div>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  // Falls back to a no-op so a missing provider never crashes a component.
  return ctx ?? { toast: () => {} };
}
