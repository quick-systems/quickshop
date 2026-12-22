"use client";

// Keys for the read-only Network REST API (/api/v1), kept apart from the plugin credentials above it on the
// account page. Creating a key needs the Network plan (the server says so with a plan denial); listing and
// revoking work on any plan, so a seller who downgraded can still switch old keys off.
import { useCallback, useEffect, useId, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCode, faCopy, faPlus, faTrash } from "@fortawesome/free-solid-svg-icons";

import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ToastContext";
import ConfirmDialog from "@/components/ConfirmDialog";
import { Skeleton } from "@/components/Skeleton";
import { EmptyState, ErrorState, Panel, iconButton, iconDangerButton, primaryButton } from "@/components/dash/ui";
import { PlanLock, UpgradePrompt, isPlanDenial } from "@/components/dash/UpgradePrompt";
import { maskedKey } from "@/lib/credential-view";
import { copyText } from "@/lib/clipboard";
import { API_REQUESTS_PER_MINUTE } from "@/lib/api-limits";

const ENDPOINTS = ["/api/v1/shops", "/api/v1/shops/:id/orders?limit=&cursor=&since=", "/api/v1/shops/:id/products?limit=&cursor=", "/api/v1/shops/:id/sales?days="];

const selectClass = "cursor-pointer rounded-lg border border-white/[0.1] bg-white/[0.03] py-2 pl-3 pr-8 text-sm font-semibold text-white outline-none transition-[color,background-color,border-color,box-shadow] duration-200 hover:border-white/[0.16] focus:border-purple-500/70 focus-visible:ring-[3px] focus-visible:ring-purple-500/25 disabled:cursor-not-allowed disabled:opacity-50";

export default function ApiKeysPanel({ index = 0 }) {
  const t = useT();
  const { toast } = useToast();
  const scopeId = useId();

  const [state, setState] = useState("loading");
  const [keys, setKeys] = useState([]);
  const [allowed, setAllowed] = useState(false);
  const [shops, setShops] = useState([]);
  const [scope, setScope] = useState("");
  const [creating, setCreating] = useState(false);
  const [fresh, setFresh] = useState(null);
  const [denial, setDenial] = useState(null);
  const [revoke, setRevoke] = useState(null);
  const [revoking, setRevoking] = useState(false);
  const [origin, setOrigin] = useState("https://quickshop.kotelek.dev");

  const load = useCallback(() => {
    return Promise.all([
      fetch("/api/api-keys", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/shops", { cache: "no-store" }).then((r) => r.json()).catch(() => null),
    ])
      .then(([data, shopData]) => {
        if (data.error || !Array.isArray(data.keys)) throw new Error("keys");
        setKeys(data.keys);
        setAllowed(Boolean(data.allowed));
        setShops(Array.isArray(shopData?.shops) ? shopData.shops.filter((shop) => shop.owned) : []);
        setState("ready");
      })
      .catch(() => setState("error"));
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setOrigin(window.location.origin);
      load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const create = async () => {
    if (creating) return;
    setCreating(true);
    setDenial(null);
    try {
      const res = await fetch("/api/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(scope ? { shop_id: scope } : {}),
      });
      const data = await res.json();
      if (isPlanDenial(data)) setDenial(data);
      else if (data.error || !data.key?.value) toast(t("Could not create the API key"), t.api(data.message, "Please try again."), { type: "error" });
      else {
        const { value, ...key } = data.key;
        setKeys((current) => [...current, key]);
        setFresh({ id: key.id, value });
        const copied = await copyText(value);
        toast(t("API key created"), copied ? t("It is on your clipboard. It is shown only once.") : t("Copy it now, it is shown only once."), { type: "success" });
      }
    } catch {
      toast(t("Could not create the API key"), t("Please try again."), { type: "error" });
    }
    setCreating(false);
  };

  const runRevoke = async () => {
    if (!revoke || revoking) return;
    setRevoking(true);
    try {
      const res = await fetch(`/api/api-keys/${encodeURIComponent(revoke.id)}`, { method: "DELETE" });
      const data = await res.json();
      if (data.error) throw new Error(data.message || "");
      setKeys((current) => current.filter((key) => key.id !== revoke.id));
      if (fresh?.id === revoke.id) setFresh(null);
      setRevoke(null);
      toast(t("API key revoked"), t("That key can no longer be used."));
    } catch (error) {
      toast(t("Could not revoke the API key"), t.api(error?.message, "Please try again."), { type: "error" });
    }
    setRevoking(false);
  };

  const copy = async (value) => {
    if (await copyText(value)) toast(t("Copied"), t("API key copied to your clipboard."));
    else toast(t("Could not copy"), t("Your browser blocked the clipboard."), { type: "error" });
  };

  const example = `curl -H "Authorization: Bearer ${fresh?.value ?? "qsa_..."}" ${origin}/api/v1/shops`;

  return (
    <Panel
      label={t("API")}
      title={t("Network API")}
      description={t("Read-only REST access to the orders, products and sales of the stores you own. Buyer emails are never included. A key is shown in full only once.")}
      className="qs-rise"
      style={{ "--i": index }}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {!allowed && state === "ready" && <PlanLock plan="NETWORK" />}
          {shops.length > 1 && (
            <>
              <label htmlFor={scopeId} className="sr-only">{t("Which stores the key can read")}</label>
              <select id={scopeId} value={scope} onChange={(e) => setScope(e.target.value)} disabled={creating} className={selectClass}>
                <option value="">{t("All your stores")}</option>
                {shops.map((shop) => (
                  <option key={shop.id} value={shop.id}>{t("Only {shop}", { shop: shop.name })}</option>
                ))}
              </select>
            </>
          )}
          <button type="button" onClick={create} disabled={creating || state !== "ready"} className={primaryButton}>
            {creating ? <span className="loader-sm" aria-hidden="true" /> : <FontAwesomeIcon icon={faPlus} className="text-xs" aria-hidden="true" />}
            {creating ? t("Creating...") : t("New API key")}
          </button>
        </div>
      }
    >
      {denial && <UpgradePrompt denial={denial} onDismiss={() => setDenial(null)} className="mt-5" />}

      {fresh && (
        <div className="mt-5 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3 sm:p-4" role="status">
          <p className="text-xs font-semibold text-emerald-300">{t("Copy this key now. It is not shown again.")}</p>
          <div className="mt-2 flex items-center gap-2">
            <code className="min-w-0 flex-1 break-all font-mono text-xs text-white">{fresh.value}</code>
            <button type="button" onClick={() => copy(fresh.value)} aria-label={t("Copy the new API key")} title={t("Copy")} className={iconButton}>
              <FontAwesomeIcon icon={faCopy} />
            </button>
          </div>
        </div>
      )}

      <div className="mt-5">
        {state === "loading" ? (
          <div className="grid gap-2" aria-hidden="true">
            <Skeleton className="h-[62px] w-full rounded-xl" />
          </div>
        ) : state === "error" ? (
          <ErrorState title={t("API keys could not be loaded")} text={t("Check your connection and try again.")} onRetry={() => { setState("loading"); load(); }} />
        ) : keys.length === 0 ? (
          <EmptyState icon={faCode} title={t("No API keys yet")} text={t("Create one to read your stores from your own tools: a Discord bot, a spreadsheet or a dashboard.")} />
        ) : (
          <ul className="grid gap-2">
            {keys.map((key) => (
              <li key={key.id} className="flex items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3 sm:p-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-mono text-sm text-white">{maskedKey(key.prefix)}</p>
                  <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                    <span className="text-white/45">{key.shopId ? t("Only {shop}", { shop: key.shopName || key.shopId }) : t("All your stores")}</span>
                    <span className="text-white/45">
                      {key.lastUsedAt ? t("Last used {date}", { date: new Date(key.lastUsedAt).toLocaleString() }) : t("Never used")}
                    </span>
                  </p>
                </div>
                <button type="button" onClick={() => setRevoke(key)} aria-label={t("Revoke API key {prefix}", { prefix: key.prefix })} title={t("Revoke")} className={iconDangerButton}>
                  <FontAwesomeIcon icon={faTrash} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-5">
        <p className="text-xs font-semibold text-white/65">{t("Try it")}</p>
        <pre className="mt-2 overflow-x-auto rounded-lg border border-white/[0.08] bg-black/40 p-3 font-mono text-xs text-white/75">{example}</pre>
        <ul className="mt-2 grid gap-1 font-mono text-[11px] text-white/50">
          {ENDPOINTS.map((path) => (
            <li key={path}>GET {path}</li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-white/40">{t("Up to {count} requests a minute per key. Answers are JSON.", { count: API_REQUESTS_PER_MINUTE })}</p>
      </div>

      <ConfirmDialog
        open={Boolean(revoke)}
        title={t("Revoke this API key?")}
        confirmLabel={t("Revoke")}
        cancelLabel={t("Keep it")}
        danger
        busy={revoking}
        onConfirm={runRevoke}
        onCancel={() => setRevoke(null)}
      >
        {t("Anything using it stops getting answers straight away.")}
      </ConfirmDialog>
    </Panel>
  );
}
