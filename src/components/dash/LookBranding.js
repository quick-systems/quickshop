"use client";

// Branding controls (Pro) and the store's own CSS (Network) on the Look page. Both save straight away through
// /api/shops/[id]/storefront, which checks the plan and that the caller owns the store.
import { useEffect, useState } from "react";

import ConfirmDialog from "@/components/ConfirmDialog";
import LogoUpload from "@/components/LogoUpload";
import { useToast } from "@/components/ToastContext";
import { useT } from "@/components/i18n/I18nProvider";
import { PlanLock, UpgradePrompt, isPlanDenial } from "@/components/dash/UpgradePrompt";
import { Switch, dangerButton, fieldLabel, inputBase, primaryButton, secondaryButton } from "@/components/dash/ui";
import { cssMessage } from "@/lib/css-message";
import { msg } from "@/lib/msg";

const panel = "rounded-2xl border border-white/[0.08] qs-surface p-5";

export default function LookBranding({ shopId }) {
  const t = useT();
  const { toast } = useToast();
  const [info, setInfo] = useState(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [denial, setDenial] = useState(null);
  const [css, setCss] = useState("");
  const [issues, setIssues] = useState([]);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/shops/${encodeURIComponent(shopId)}/storefront`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.error) setFailed(true);
        else {
          setInfo(data);
          setCss(data.customCss ?? "");
        }
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [shopId]);

  const send = async (body, done) => {
    setBusy(true);
    setDenial(null);
    try {
      const res = await fetch(`/api/shops/${encodeURIComponent(shopId)}/storefront`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({ error: true, message: msg("Could not save. Please try again.") }));
      if (isPlanDenial(data)) setDenial(data);
      else if (data.error) {
        setIssues(Array.isArray(data.issues) ? data.issues : []);
        toast(t("Couldn't save"), cssMessage(t, data.message), { type: "error" });
      } else {
        setInfo(data);
        setCss(data.customCss ?? "");
        setIssues([]);
        done?.(data);
      }
    } catch {
      toast(t("Couldn't save"), t("Please try again."), { type: "error" });
    }
    setBusy(false);
  };

  if (failed || !info) return null;
  const owner = info.isOwner;
  const branding = info.storefront.branding;
  const cssDirty = css !== (info.customCss ?? "");
  const cssLocked = !info.features.customCss;

  return (
    <>
      {denial && <UpgradePrompt denial={denial} onDismiss={() => setDenial(null)} />}

      <section aria-labelledby="look-branding" className={panel}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id="look-branding" className="text-sm font-semibold text-white">
            {t("Branding")}
          </h2>
          {!info.features.branding && <PlanLock plan="PRO" />}
        </div>
        <div className="flex flex-col gap-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className={fieldLabel}>{t("Hide the quickshop credit")}</p>
              <p className="mt-1 text-[11px] font-medium text-white/35">
                {t("Removes \"Powered by quickshop\" from the store footer and from link previews. The legal links and the Minecraft notice stay.")}
              </p>
            </div>
            <Switch
              checked={branding.hideCredit}
              disabled={!owner || busy}
              onChange={(value) => send({ storefront: { branding: { hideCredit: value } } })}
              aria-label={t("Hide the quickshop credit")}
            />
          </div>
          <div>
            <p className={`mb-2 ${fieldLabel}`}>{t("Browser tab icon")}</p>
            <p className="mb-3 text-[11px] font-medium text-white/35">{t("A square image works best. Without one, the store uses its logo.")}</p>
            {owner ? (
              <div className="flex flex-wrap items-center gap-3">
                {/* The upload route's "modes" folder holds icons; the store keeps only the address. */}
                <LogoUpload
                  kind="modes"
                  shopId={shopId}
                  value={branding.favicon}
                  onChange={(url) => send({ storefront: { branding: { favicon: url } } })}
                  onError={(message) => toast(t("Upload failed"), message, { type: "error" })}
                />
                {branding.favicon && (
                  <button type="button" className={secondaryButton} disabled={busy} onClick={() => send({ storefront: { branding: { favicon: null } } })}>
                    {t("Use the logo")}
                  </button>
                )}
              </div>
            ) : null}
          </div>
          {!info.features.branding && (branding.hideCredit || branding.favicon) && (
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-200">
              {t("Your plan no longer includes branding, so the store shows the credit and its logo icon again. Your settings are kept.")}
            </p>
          )}
        </div>
      </section>

      <section aria-labelledby="look-css" className={panel}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id="look-css" className="text-sm font-semibold text-white">
            {t("Custom CSS")}
          </h2>
          {cssLocked && <PlanLock plan="NETWORK" />}
        </div>
        {cssLocked && info.customCssStored && (
          <p className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-200">
            {t("Your custom CSS is saved but not shown, because your plan no longer includes it. You can still reset it.")}
          </p>
        )}
        {owner ? (
          <div className="flex flex-col gap-4">
            <p className="text-[11px] font-medium text-white/35">
              {t("Same rules as theme CSS: start selectors with .qs-store, use the store's classes, no url(), @import or scripts. Up to 64 KB.")}
            </p>
            <textarea
              value={css}
              onChange={(event) => setCss(event.target.value)}
              spellCheck={false}
              rows={10}
              aria-label={t("Custom CSS")}
              placeholder=".qs-store .qs-card { border-radius: 4px; }"
              className={`${inputBase} min-h-40 resize-y font-mono text-xs leading-relaxed`}
            />
            {issues.length > 0 && (
              <ul className="flex flex-col gap-1 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-200" role="alert">
                {issues.slice(0, 8).map((issue, index) => (
                  <li key={index}>{t("Line {line}: {message}", { line: issue.line ?? "?", message: cssMessage(t, issue.message) })}</li>
                ))}
              </ul>
            )}
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className={fieldLabel}>{t("Pause custom CSS")}</p>
                <p className="mt-1 text-[11px] font-medium text-white/35">{t("Shows the store without it while you fix something. The CSS stays saved.")}</p>
              </div>
              <Switch
                checked={info.storefront.customCssPaused}
                disabled={busy}
                onChange={(value) => send({ storefront: { customCssPaused: value } })}
                aria-label={t("Pause custom CSS")}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={primaryButton}
                disabled={busy || !cssDirty}
                onClick={() => send({ customCss: css }, () => toast(t("Custom CSS saved"), t("It is live on your store."), { type: "success" }))}
              >
                {busy ? t("Saving...") : t("Save CSS")}
              </button>
              {cssDirty && (
                <button type="button" className={secondaryButton} disabled={busy} onClick={() => setCss(info.customCss ?? "")}>
                  {t("Discard")}
                </button>
              )}
              {info.customCssStored && (
                <button type="button" className={dangerButton} disabled={busy} onClick={() => setConfirmReset(true)}>
                  {t("Reset CSS")}
                </button>
              )}
            </div>
          </div>
        ) : (
          <p className="text-xs font-medium text-white/40">{t("Only the shop owner can change branding and custom CSS.")}</p>
        )}
      </section>

      <ConfirmDialog
        open={confirmReset}
        title={t("Remove your custom CSS?")}
        confirmLabel={t("Remove CSS")}
        cancelLabel={t("Keep it")}
        danger
        busy={busy}
        onConfirm={() => {
          setConfirmReset(false);
          send({ customCss: null }, () => toast(t("Custom CSS removed"), t("The store shows the theme as it is."), { type: "success" }));
        }}
        onCancel={() => setConfirmReset(false)}
      >
        <p>{t("The store goes back to the theme and your look settings. This cannot be undone.")}</p>
      </ConfirmDialog>
    </>
  );
}
