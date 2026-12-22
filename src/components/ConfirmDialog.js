"use client";

import { useId, useRef } from "react";

import Dialog from "@/components/Dialog";
import { useT } from "@/components/i18n/I18nProvider";
import { dangerSolidButton, primaryButton, secondaryButton } from "@/components/dash/ui";

export default function ConfirmDialog({ open, title, children, confirmLabel, cancelLabel, danger = false, busy = false, onConfirm, onCancel }) {
  const t = useT();
  const titleId = useId();
  const bodyId = useId();
  const confirmRef = useRef(null);

  return (
    <Dialog open={open} onClose={onCancel} busy={busy} role="alertdialog" labelledBy={titleId} describedBy={bodyId} initialFocus={confirmRef}>
      <h2 id={titleId} className="text-lg font-bold text-white">
        {title}
      </h2>
      <div id={bodyId} className="mt-2 text-sm font-medium text-white/60">
        {children}
      </div>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} disabled={busy} className={secondaryButton}>
          {cancelLabel ?? t("Cancel")}
        </button>
        <button ref={confirmRef} type="button" onClick={onConfirm} disabled={busy} className={`${danger ? dangerSolidButton : primaryButton} qs-press`}>
          {busy && <span className="loader-sm" aria-hidden="true" />}
          {busy ? t("Working...") : confirmLabel ?? t("Confirm")}
        </button>
      </div>
    </Dialog>
  );
}
