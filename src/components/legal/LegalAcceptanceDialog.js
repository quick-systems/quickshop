"use client";

import { useEffect, useRef, useState } from "react";

import { focusRing, primaryButton, secondaryButton } from "@/components/dash/ui";
import { useT } from "@/components/i18n/I18nProvider";
import { LEGAL_ACCEPTANCE_EVENT } from "@/lib/legal-client";

// The dashboard banner's links already name a language; both versions are offered here.
const docHref = (url, lang) => `${String(url).split("?")[0]}?lang=${lang}`;

const docLink = `rounded font-bold text-purple-500 transition-colors duration-200 hover:text-white ${focusRing}`;

export default function LegalAcceptanceDialog() {
  const t = useT();
  const [pending, setPending] = useState(null);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const current = useRef(null);

  useEffect(() => {
    const onRequest = (event) => {
      event.preventDefault();
      current.current?.resolve(false);
      current.current = { documents: event.detail.documents, resolve: event.detail.resolve };
      setPending(current.current);
      setAgreed(false);
      setMessage("");
    };
    window.addEventListener(LEGAL_ACCEPTANCE_EVENT, onRequest);
    return () => window.removeEventListener(LEGAL_ACCEPTANCE_EVENT, onRequest);
  }, []);

  if (!pending) return null;

  const close = (result) => {
    pending.resolve(result);
    current.current = null;
    setPending(null);
    setBusy(false);
  };

  const accept = async () => {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/legal/accept", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ documents: pending.documents.map(({ id, version }) => ({ id, version })) }),
      });
      const data = await response.json().catch(() => null);
      if (response.ok) return close(true);
      if (data?.code === "legal_version_changed" && Array.isArray(data.documents)) {
        current.current = { ...pending, documents: data.documents };
        setPending(current.current);
        setAgreed(false);
      }
      setMessage(t.api(data?.message, "Could not save your acceptance. Try again."));
    } catch {
      setMessage(t("Could not save your acceptance. Try again."));
    }
    setBusy(false);
  };

  return (
    <div className="qs-fade fixed inset-0 z-[10000] flex items-end justify-center bg-black/70 p-4 backdrop-blur-md sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-acceptance-title"
        className="qs-pop max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-white/10 bg-[#0d0d0f] p-6 shadow-2xl"
      >
        <h2 id="legal-acceptance-title" className="text-lg font-bold text-white">
          {t("Accept the current terms")}
        </h2>
        <p className="mt-2 text-sm font-medium text-white/60">
          {t("Before you continue, read and accept these documents. Reading, exporting your data and deleting your account never need this.")}
        </p>
        <ul className="mt-4 flex flex-col gap-2">
          {pending.documents.map((doc) => (
            <li key={doc.id} className="flex flex-wrap items-center justify-between gap-2 text-sm font-medium text-white/80">
              <span>
                {doc.title?.[t.lang] ?? doc.title?.en ?? doc.id} <span className="font-mono text-xs text-white/40">({doc.version})</span>
              </span>
              <span className="flex gap-3">
                <a href={docHref(doc.url, "en")} target="_blank" rel="noreferrer" className={docLink}>
                  English
                </a>
                <a href={docHref(doc.url, "pl")} target="_blank" rel="noreferrer" className={docLink}>
                  Polski
                </a>
              </span>
            </li>
          ))}
        </ul>
        <label className="mt-5 flex cursor-pointer items-start gap-3 text-sm font-medium text-white/70">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(event) => setAgreed(event.target.checked)}
            className={`mt-0.5 h-4 w-4 shrink-0 accent-purple-500 ${focusRing}`}
          />
          {t("I have read and accept these documents.")}
        </label>
        {message && (
          <p role="alert" className="qs-error-in mt-3 text-sm font-medium text-red-300">
            {message}
          </p>
        )}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => close(false)} className={secondaryButton}>
            {t("Cancel")}
          </button>
          <button type="button" disabled={!agreed || busy} onClick={accept} className={`${primaryButton} qs-press`}>
            {busy && <span className="loader-sm" aria-hidden="true" />}
            {busy ? t("Saving...") : t("Accept and continue")}
          </button>
        </div>
      </div>
    </div>
  );
}
