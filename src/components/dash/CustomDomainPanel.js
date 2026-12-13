"use client";

import { useCallback, useEffect, useId, useState } from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowUpRightFromSquare, faCopy, faTrash } from "@fortawesome/free-solid-svg-icons";

import ConfirmDialog from "@/components/ConfirmDialog";
import { useToast } from "@/components/ToastContext";
import { Skeleton } from "@/components/Skeleton";
import { Badge, FieldError, Panel, inputBase, primaryButton, secondaryButton, smallButton } from "@/components/dash/ui";
import { MAX_DOMAIN_LENGTH, normalizeDomain } from "@/lib/custom-domain";
import { copyText } from "@/lib/clipboard";

const CHECK_STYLE = {
  ok: { dot: "bg-emerald-400", text: "text-emerald-300" },
  fail: { dot: "bg-amber-400", text: "text-amber-300" },
};

function status(domain, allowed) {
  if (domain.live) return { tone: "success", label: "Live" };
  if (domain.verified && !allowed) return { tone: "locked", label: "Paused" };
  return { tone: "warning", label: "Waiting for DNS" };
}

function CopyValue({ value, label }) {
  const { toast } = useToast();
  const copy = async () => {
    if (await copyText(value)) toast("Copied", `${label} copied to your clipboard.`);
    else toast("Could not copy", "Select the value and copy it by hand.", { type: "error" });
  };
  return (
    <span className="flex min-w-0 items-center gap-2">
      <code className="min-w-0 break-all rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 font-mono text-xs text-white">{value}</code>
      <button type="button" onClick={copy} className={smallButton} aria-label={`Copy ${label.toLowerCase()}`}>
        <FontAwesomeIcon icon={faCopy} aria-hidden="true" />
      </button>
    </span>
  );
}

function RecordList({ records }) {
  return (
    <div className="mt-4 flex flex-col gap-3">
      {records.map((record) => (
        <div key={`${record.type}-${record.host}-${record.value}`} className="rounded-xl border border-white/10 bg-black/30 p-4">
          <div className="flex items-center gap-2">
            <Badge tone="info">{record.type}</Badge>
            <span className="truncate font-mono text-[11px] text-white/35">{record.host}</span>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <div className="min-w-0">
              <p className="font-mono text-[10px] tracking-[0.3em] text-white/35">NAME</p>
              <div className="mt-1.5"><CopyValue value={record.name} label="Name" /></div>
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[10px] tracking-[0.3em] text-white/35">VALUE</p>
              <div className="mt-1.5"><CopyValue value={record.value} label="Value" /></div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function CheckRow({ title, result }) {
  const style = result.ok ? CHECK_STYLE.ok : CHECK_STYLE.fail;
  return (
    <li className="flex items-start gap-3">
      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${style.dot}`} aria-hidden="true" />
      <span className="min-w-0">
        <span className={`block text-sm font-bold ${style.text}`}>{title}</span>
        <span className="mt-0.5 block break-words text-sm font-medium text-white/45">{result.message}</span>
      </span>
    </li>
  );
}

export default function CustomDomainPanel({ shopId, index = 0 }) {
  const { toast } = useToast();
  const inputId = useId();
  const [state, setState] = useState({ phase: "loading" });
  const [draft, setDraft] = useState("");
  const [error, setError] = useState(null);
  const [conflict, setConflict] = useState(null);
  const [busy, setBusy] = useState(null);
  const [check, setCheck] = useState(null);
  const [confirming, setConfirming] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/shops/${encodeURIComponent(shopId)}/domain`, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) throw new Error("domain");
      setState({ phase: "ready", data });
    } catch {
      setState({ phase: "error" });
    }
  }, [shopId]);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const call = async (method, body) => {
    const res = await fetch(`/api/shops/${encodeURIComponent(shopId)}/domain`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    return { res, data };
  };

  const add = async (event) => {
    event.preventDefault();
    if (busy) return;
    const local = normalizeDomain(draft);
    if (local.error) {
      setError(local.error);
      return;
    }
    setBusy("add");
    setError(null);
    setConflict(null);
    try {
      const { res, data } = await call("PUT", { domain: local.domain });
      if (!res.ok || data.error) {
        setError(data.message || "Could not add the domain. Please try again.");
        if (data.record) setConflict(data.record);
      } else {
        setState({ phase: "ready", data });
        setDraft("");
        setCheck(null);
        toast("Domain added", "Create the DNS records below, then press Check DNS.", { type: "success" });
      }
    } catch {
      setError("Could not add the domain. Please try again.");
    }
    setBusy(null);
  };

  const verify = async () => {
    if (busy) return;
    setBusy("check");
    try {
      const { res, data } = await call("POST");
      if (!res.ok || data.error) {
        toast("Could not check DNS", data.message || "Please try again.", { type: "error" });
      } else {
        const wasVerified = state.data?.domain?.verified;
        setState({ phase: "ready", data });
        setCheck(data.check);
        if (data.check?.ok && !wasVerified) toast("Domain verified", `${data.domain.name} now opens your store.`, { type: "success" });
      }
    } catch {
      toast("Could not check DNS", "Please try again.", { type: "error" });
    }
    setBusy(null);
  };

  const remove = async () => {
    if (busy) return;
    setBusy("remove");
    try {
      const { res, data } = await call("DELETE");
      if (!res.ok || data.error) {
        toast("Could not remove the domain", data.message || "Please try again.", { type: "error" });
      } else {
        setState({ phase: "ready", data });
        setCheck(null);
        toast("Domain removed", "Your store no longer loads on that domain.");
      }
    } catch {
      toast("Could not remove the domain", "Please try again.", { type: "error" });
    }
    setBusy(null);
    setConfirming(false);
  };

  if (state.phase === "ready" && !state.data.enabled) return null;

  const data = state.data;
  const domain = data?.domain;
  const badge = domain ? status(domain, data.allowed) : null;

  return (
    <Panel
      label="CUSTOM DOMAIN"
      className="qs-rise"
      style={{ "--i": index }}
      actions={<Badge tone="pro">Pro</Badge>}
      description="Open this store on your own domain, like shop.example.com, instead of a quickshop link."
    >

      {state.phase === "loading" && <Skeleton className="mt-6 h-24 w-full rounded-xl" />}

      {state.phase === "error" && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/20 bg-red-500/[0.04] p-4">
          <p className="text-sm font-medium text-white/55">The custom domain settings could not be loaded.</p>
          <button type="button" onClick={load} className={smallButton}>Try again</button>
        </div>
      )}

      {state.phase === "ready" && !domain && !data.allowed && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-purple-500/30 bg-purple-500/5 p-4">
          <p className="text-sm font-medium text-white/60">Custom domains are part of Pro.</p>
          <Link href="/app/account/change-plan" className={primaryButton}>See Pro</Link>
        </div>
      )}

      {state.phase === "ready" && !domain && data.allowed && !data.owned && (
        <p className="mt-6 text-sm font-medium text-white/45">Only the shop owner can add a custom domain.</p>
      )}

      {state.phase === "ready" && !domain && data.allowed && data.owned && (
        <form onSubmit={add} noValidate className="mt-6">
          <label htmlFor={inputId} className="text-sm font-bold text-white">Domain</label>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              id={inputId}
              value={draft}
              maxLength={MAX_DOMAIN_LENGTH}
              onChange={(event) => {
                setDraft(event.target.value);
                if (error) setError(null);
              }}
              placeholder="shop.example.com"
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              inputMode="url"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${inputId}-error` : `${inputId}-help`}
              className={`${inputBase} py-3 font-mono ${error ? "border-red-500/50" : ""}`}
            />
            <button type="submit" disabled={busy === "add" || !draft.trim()} className={`${primaryButton} sm:py-3`}>
              {busy === "add" && <span className="loader-sm" aria-hidden="true" />}
              {busy === "add" ? "Adding" : "Add domain"}
            </button>
          </div>
          <FieldError id={`${inputId}-error`}>{error}</FieldError>
          {conflict && (
            <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
              <p className="font-mono text-[10px] tracking-[0.3em] text-amber-300/80">TXT {conflict.host}</p>
              <div className="mt-2"><CopyValue value={conflict.value} label="Value" /></div>
            </div>
          )}
          <p id={`${inputId}-help`} className="mt-2 text-xs font-medium text-white/35">
            A subdomain like shop.example.com is easiest. A root domain like example.com works too, with an A record.
          </p>
        </form>
      )}

      {state.phase === "ready" && domain && (
        <div className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="truncate font-mono text-base font-bold text-white">{domain.name}</span>
              <Badge tone={badge.tone}>{badge.label}</Badge>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {domain.live && (
                <a href={`https://${domain.name}`} target="_blank" rel="noopener noreferrer" className={smallButton}>
                  <FontAwesomeIcon icon={faArrowUpRightFromSquare} aria-hidden="true" />
                  Visit
                </a>
              )}
              {data.owned && (
                <button type="button" onClick={() => setConfirming(true)} disabled={Boolean(busy)} className={smallButton}>
                  <FontAwesomeIcon icon={faTrash} aria-hidden="true" />
                  Remove
                </button>
              )}
            </div>
          </div>

          {domain.verified && !data.allowed && (
            <p className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm font-medium text-amber-200/90">
              This store is on Basic, so the domain is not served right now. It stays saved and comes back when you{" "}
              <Link href="/app/account/change-plan" className="font-bold text-white underline-offset-4 hover:underline">upgrade to Pro</Link>.
            </p>
          )}

          <p className="mt-6 text-sm font-bold text-white">DNS records</p>
          <p className="mt-1 text-xs font-medium text-white/35">
            {domain.verified
              ? "Keep these records at your DNS provider. Removing them takes the store offline on this domain."
              : `Create ${domain.records.length === 1 ? "this record" : "these records"} at the company that manages DNS for your domain. If it asks for the full name, use the grey host shown above each record.`}
          </p>
          {domain.apex && !domain.records.some((record) => record.type !== "TXT") && (
            <p className="mt-4 text-sm font-medium text-amber-300/90">Root domains are not available yet. Remove this one and use a subdomain, like shop.{domain.name}.</p>
          )}
          <RecordList records={domain.records} />

          {check && (
            <ul className="qs-fade mt-6 flex flex-col gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4" role="status">
              <CheckRow title={check.routing.ok ? "Points to quickshop" : "Not pointing to quickshop yet"} result={check.routing} />
              <CheckRow title={check.ownership.ok ? "Ownership confirmed" : "Ownership not confirmed yet"} result={check.ownership} />
            </ul>
          )}

          {data.owned && data.allowed && (
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button type="button" onClick={verify} disabled={Boolean(busy)} className={domain.verified ? secondaryButton : primaryButton}>
                {busy === "check" && <span className="loader-sm" aria-hidden="true" />}
                {busy === "check" ? "Checking" : domain.verified ? "Check again" : "Check DNS"}
              </button>
              <p className="text-xs font-medium text-white/35">
                New records usually show up within minutes, sometimes up to 48 hours. The first visit can take a few seconds while the certificate is issued.
              </p>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirming}
        title={`Remove ${domain?.name ?? "this domain"}?`}
        confirmLabel="Remove domain"
        cancelLabel="Keep it"
        danger
        busy={busy === "remove"}
        onConfirm={remove}
        onCancel={() => setConfirming(false)}
      >
        Your store stops loading on this domain right away. Its quickshop link keeps working, and you can delete the DNS records afterwards.
      </ConfirmDialog>
    </Panel>
  );
}
