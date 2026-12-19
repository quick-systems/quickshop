"use client";

import { Fragment, useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowUpRightFromSquare, faCheck, faCloud, faCopy, faServer, faTrash } from "@fortawesome/free-solid-svg-icons";
import { faCloudflare } from "@fortawesome/free-brands-svg-icons";

import ConfirmDialog from "@/components/ConfirmDialog";
import { useToast } from "@/components/ToastContext";
import { Skeleton } from "@/components/Skeleton";
import { Badge, FieldError, Panel, focusRing, inputBase, labelClass, primaryButton, secondaryButton, smallButton } from "@/components/dash/ui";
import { MAX_DOMAIN_LENGTH, normalizeDomain } from "@/lib/custom-domain";
import { copyText } from "@/lib/clipboard";

const CHECK_STYLE = {
  ok: { dot: "bg-emerald-400", text: "text-emerald-300" },
  fail: { dot: "bg-amber-400", text: "text-amber-300" },
};

const ROUTING_TITLES = {
  ok: "Points to quickshop",
  proxied: "Proxied by Cloudflare",
  wrong_target: "Points somewhere else",
  extra: "Another record is in the way",
  aaaa: "Another record is in the way",
  missing: "Not pointing to quickshop yet",
  lookup_failed: "DNS lookup failed",
};

const OWNERSHIP_TITLES = {
  ok: "Ownership confirmed",
  mismatch: "Ownership TXT has another value",
  missing: "Ownership TXT not found yet",
  lookup_failed: "TXT lookup failed",
};

const RETURN_PARAMS = ["domain_connect", "error", "error_description", "state"];
const FOLLOW_UPS = 3;
const FOLLOW_UP_MS = 10_000;
const COLUMNS = ["Type", "Name", "Value", "TTL", "Proxy"];

const copyButton = `inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/[0.08] bg-white/5 text-[11px] text-white/60 transition-colors duration-200 hover:border-purple-500/40 hover:text-white ${focusRing}`;

function status(domain, allowed) {
  if (domain.live) return { tone: "success", label: "Live" };
  if (domain.verified && !allowed) return { tone: "locked", label: "Paused" };
  return { tone: "warning", label: "Waiting for DNS" };
}

const stillPropagating = (check) =>
  [check.routing, check.ownership].some((result) => !result.ok && (result.code === "missing" || result.code === "lookup_failed"));

function CopyButton({ value, label }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    if (await copyText(value)) {
      setCopied(true);
      toast("Copied", `${label} copied to your clipboard.`);
    } else {
      toast("Could not copy", "Select the value and copy it by hand.", { type: "error" });
    }
  };

  return (
    <button type="button" onClick={copy} className={copyButton} aria-label={`Copy ${label}`}>
      <FontAwesomeIcon key={copied ? "done" : "copy"} icon={copied ? faCheck : faCopy} className={copied ? "qs-mark text-emerald-300" : ""} aria-hidden="true" />
    </button>
  );
}

function Breakable({ text }) {
  return String(text)
    .split(/(?<=[.=])/)
    .map((part, index) => (
      <Fragment key={index}>
        {index > 0 && <wbr />}
        {part}
      </Fragment>
    ));
}

function CopyCell({ value, label, full }) {
  return (
    <div className="flex min-w-0 items-start gap-2">
      <div className="min-w-0 flex-1 pt-1">
        <code className="block font-mono text-[13px] font-semibold leading-snug text-white [overflow-wrap:anywhere]"><Breakable text={value} /></code>
        {full && full !== value && <span className="mt-1 block font-mono text-[11px] leading-snug text-white/30 [overflow-wrap:anywhere]"><Breakable text={full} /></span>}
      </div>
      <CopyButton value={value} label={label} />
    </div>
  );
}

function ProxyStatus({ record, cloudflare, labelled = false }) {
  if (cloudflare && record.proxiable) {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1 text-xs font-bold text-white">
        <FontAwesomeIcon icon={faCloud} className="text-[11px] text-zinc-400" aria-hidden="true" />
        DNS only
      </span>
    );
  }
  return <span className="whitespace-nowrap text-xs font-medium text-white/35">{cloudflare ? "DNS only" : labelled ? "Proxy off" : "Off"}</span>;
}

function RecordTable({ records, cloudflare }) {
  const ttl = cloudflare ? "Auto" : "Default";
  const key = (record) => `${record.type}-${record.host}-${record.value}`;
  return (
    <>
      <div className="mt-4 hidden overflow-hidden rounded-xl border border-white/[0.08] lg:block">
        <table className="w-full table-fixed border-collapse text-left">
          <colgroup>
            <col className="w-[5.5rem]" />
            <col className="w-[28%]" />
            <col />
            <col className="w-[4.25rem]" />
            <col className="w-[8rem]" />
          </colgroup>
          <thead>
            <tr className="border-b border-white/[0.08] bg-white/[0.03]">
              {COLUMNS.map((column) => (
                <th key={column} scope="col" className="px-3 py-2.5 font-mono first:pl-4 text-[10px] font-medium tracking-[0.14em] text-white/40">
                  {column.toUpperCase()}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {records.map((record, index) => (
              <tr key={key(record)} style={{ "--i": index }} className="qs-rise border-b border-white/5 align-top last:border-0">
                <td className="py-3.5 pl-4 pr-3"><Badge tone="info">{record.type}</Badge></td>
                <td className="px-3 py-3"><CopyCell value={record.name} full={record.host} label={`${record.type} name`} /></td>
                <td className="px-3 py-3"><CopyCell value={record.value} label={`${record.type} value`} /></td>
                <td className="px-3 py-3.5 text-sm font-medium text-white/60">{ttl}</td>
                <td className="px-3 py-3"><ProxyStatus record={record} cloudflare={cloudflare} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="mt-4 flex flex-col gap-3 lg:hidden">
        {records.map((record, index) => (
          <li key={key(record)} style={{ "--i": index }} className="qs-rise rounded-xl border border-white/[0.08] bg-black/30 p-4">
            <div className="flex items-center justify-between gap-3">
              <Badge tone="info">{record.type}</Badge>
              <ProxyStatus record={record} cloudflare={cloudflare} labelled />
            </div>
            <dl className="mt-3 flex flex-col gap-3">
              <div>
                <dt className={labelClass}>NAME</dt>
                <dd className="mt-1"><CopyCell value={record.name} full={record.host} label={`${record.type} name`} /></dd>
              </div>
              <div>
                <dt className={labelClass}>VALUE</dt>
                <dd className="mt-1"><CopyCell value={record.value} label={`${record.type} value`} /></dd>
              </div>
              <div className="flex items-baseline gap-3">
                <dt className={labelClass}>TTL</dt>
                <dd className="text-xs font-medium text-white/60">{ttl}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}

function DnsHost({ dns }) {
  if (!dns) return null;
  const cloudflare = dns.provider.id === "cloudflare";
  const server = dns.nameservers[0];
  return (
    <div className="mt-5 flex min-w-0 items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-black/30 text-sm">
        <FontAwesomeIcon icon={cloudflare ? faCloudflare : faServer} className={cloudflare ? "text-[#f38020]" : "text-white/40"} aria-hidden="true" />
      </span>
      <p className="min-w-0 break-words text-sm font-medium text-white/50">
        {dns.provider.name ? (
          <>DNS for <span className="font-mono text-white/80">{dns.zone}</span> is managed at <span className="font-bold text-white">{dns.provider.name}</span>.</>
        ) : server ? (
          <>DNS for <span className="font-mono text-white/80">{dns.zone}</span> is managed at <span className="break-all font-mono text-white/80">{server}</span>.</>
        ) : (
          <>We could not look up who manages DNS for <span className="font-mono text-white/80">{dns.zone}</span>. Add the records wherever you edit its DNS.</>
        )}
      </p>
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
  const [manual, setManual] = useState(false);
  const [notice, setNotice] = useState(null);
  const latest = useRef(null);
  const checking = useRef(false);
  const returnHandled = useRef(false);

  const endpoint = `/api/shops/${encodeURIComponent(shopId)}/domain`;

  useEffect(() => {
    latest.current = state.data ?? null;
  }, [state]);

  const load = useCallback(async () => {
    try {
      const res = await fetch(endpoint, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) throw new Error("domain");
      setState({ phase: "ready", data });
    } catch {
      setState({ phase: "error" });
    }
  }, [endpoint]);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    const restore = (event) => {
      if (event.persisted) setBusy(null);
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  const call = useCallback(async (method, body, path = "") => {
    const res = await fetch(`${endpoint}${path}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    return { res, data };
  }, [endpoint]);

  const runCheck = useCallback(async () => {
    if (checking.current) return null;
    checking.current = true;
    setBusy("check");
    try {
      const { res, data } = await call("POST");
      if (!res.ok || data.error) {
        toast("Could not check DNS", data.message || "Please try again.", { type: "error" });
        return null;
      }
      const wasVerified = Boolean(latest.current?.domain?.verified);
      setState({ phase: "ready", data });
      setCheck(data.check);
      if (data.check && !data.check.ok) setManual(true);
      if (data.check?.ok && !wasVerified) toast("Domain verified", `${data.domain.name} now opens your store.`, { type: "success" });
      return data.check;
    } catch {
      toast("Could not check DNS", "Please try again.", { type: "error" });
      return null;
    } finally {
      checking.current = false;
      setBusy(null);
    }
  }, [call, toast]);

  const followConnect = useCallback(async () => {
    for (let attempt = 0; attempt <= FOLLOW_UPS; attempt += 1) {
      if (attempt) await new Promise((resolve) => setTimeout(resolve, FOLLOW_UP_MS));
      const result = await runCheck();
      if (!result || result.ok || !stillPropagating(result)) break;
    }
    setNotice(null);
  }, [runCheck]);

  useEffect(() => {
    if (state.phase !== "ready" || returnHandled.current) return;
    const params = new URLSearchParams(window.location.search);
    if (!params.has("domain_connect")) return;
    returnHandled.current = true;
    const failed = params.get("error");
    for (const name of RETURN_PARAMS) params.delete(name);
    const query = params.toString();
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`);
    if (!state.data.domain) return;

    const timer = setTimeout(() => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.getElementById("custom-domain")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      if (failed) {
        setNotice({
          tone: "warn",
          text: failed === "access_denied"
            ? "Nothing was changed at your DNS provider. Connect again, or add the records by hand."
            : "Your DNS provider could not add the records. Connect again, or add them by hand.",
        });
        setManual(true);
        return;
      }
      setNotice({ tone: "info", text: "Records added. Checking that they are live; new records can take a minute to show up." });
      followConnect();
    }, 0);
    return () => clearTimeout(timer);
  }, [state, followConnect]);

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
        setManual(false);
        setNotice(null);
        const offered = data.domain?.dns?.connect?.provider;
        toast("Domain added", offered ? `Connect with ${offered}, or create the records by hand.` : "Create the DNS records below, then press Check DNS.", { type: "success" });
      }
    } catch {
      setError("Could not add the domain. Please try again.");
    }
    setBusy(null);
  };

  const verify = () => {
    if (busy) return;
    setNotice(null);
    runCheck();
  };

  const connect = async () => {
    if (busy) return;
    setBusy("connect");
    try {
      const { res, data } = await call("POST", undefined, "/connect");
      if (!res.ok || data.error || !data.url) throw new Error(data.message);
      window.location.assign(data.url);
    } catch (err) {
      toast("Could not start the connection", err?.message || "Please try again, or add the records by hand.", { type: "error" });
      setBusy(null);
    }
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
        setNotice(null);
        setManual(false);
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
  const dns = domain?.dns ?? null;
  const cloudflare = dns?.provider.id === "cloudflare";
  const offer = domain && !domain.verified && data.owned && data.allowed ? dns?.connect ?? null : null;
  const showRecords = !offer || manual;
  const providerName = dns?.provider.name;
  const count = domain?.records.length ?? 0;
  const these = count === 1 ? "this record" : "these records";

  return (
    <Panel
      id="custom-domain"
      label="CUSTOM DOMAIN"
      className="qs-rise scroll-mt-24"
      style={{ "--i": index }}
      actions={<Badge tone="pro">Pro and Network</Badge>}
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
          <p className="text-sm font-medium text-white/60">Custom domains come with the Pro and Network plans.</p>
          <Link href="/app/account/change-plan" className={primaryButton}>See plans</Link>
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
            <button type="submit" disabled={busy === "add" || !draft.trim()} className={`${primaryButton} qs-press sm:py-3`}>
              {busy === "add" && <span className="loader-sm" aria-hidden="true" />}
              {busy === "add" ? "Adding" : "Add domain"}
            </button>
          </div>
          <FieldError id={`${inputId}-error`}>{error}</FieldError>
          {conflict && (
            <div className="qs-fade mt-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
              <p className="font-mono text-[10px] tracking-[0.14em] text-amber-300/80">TXT RECORD</p>
              <dl className="mt-3 flex flex-col gap-3">
                <div>
                  <dt className={labelClass}>NAME</dt>
                  <dd className="mt-1"><CopyCell value={conflict.name ?? conflict.host} full={conflict.host} label="TXT name" /></dd>
                </div>
                <div>
                  <dt className={labelClass}>VALUE</dt>
                  <dd className="mt-1"><CopyCell value={conflict.value} label="TXT value" /></dd>
                </div>
              </dl>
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
              This store is on the Free plan, so the domain is not served right now. It stays saved and comes back when you{" "}
              <Link href="/app/account/change-plan" className="font-bold text-white underline-offset-4 hover:underline">upgrade to Pro or Network</Link>.
            </p>
          )}

          <DnsHost dns={dns} />

          {notice && (
            <p
              role="status"
              className={`qs-fade mt-4 rounded-xl border p-4 text-sm font-medium ${notice.tone === "warn" ? "border-amber-500/30 bg-amber-500/5 text-amber-200/90" : "border-purple-500/30 bg-purple-500/5 text-white/70"}`}
            >
              {notice.text}
            </p>
          )}

          {offer && (
            <div className="qs-fade mt-4 rounded-xl border border-purple-500/30 bg-purple-500/5 p-4 sm:p-5">
              <p className="text-sm font-bold text-white">Set it up in one click</p>
              <p className="mt-1 text-sm font-medium text-white/50">
                {offer.provider} adds {count === 1 ? "the record" : `the ${count} records`} for you{cloudflare ? ", set to DNS only" : ""}. You approve the change in your {offer.provider} account and come straight back here, where we check DNS for you.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button type="button" onClick={connect} disabled={Boolean(busy)} className={`${primaryButton} qs-press`}>
                  {busy === "connect" ? <span className="loader-sm" aria-hidden="true" /> : <FontAwesomeIcon icon={offer.provider === "Cloudflare" ? faCloudflare : faServer} aria-hidden="true" />}
                  {busy === "connect" ? `Opening ${offer.provider}` : `Connect with ${offer.provider}`}
                </button>
                <button type="button" onClick={() => setManual((open) => !open)} aria-expanded={manual} aria-controls={`${inputId}-records`} className={secondaryButton}>
                  {manual ? "Hide the records" : "Add records by hand"}
                </button>
              </div>
            </div>
          )}

          {showRecords && (
            <div id={`${inputId}-records`} className={offer ? "qs-fade" : undefined}>
              <p className="mt-6 text-sm font-bold text-white">DNS records</p>
              <p className="mt-1 text-xs font-medium text-white/35">
                {domain.verified
                  ? `Keep ${these}${providerName ? ` at ${providerName}` : ""}. Removing them takes the store offline on this domain.`
                  : `Create ${these}${providerName ? ` at ${providerName}` : " where you manage DNS for your domain"}. Type each name exactly as shown; if your provider asks for the full name, use the grey one under it.`}
              </p>
              {domain.apex && !domain.records.some((record) => record.type !== "TXT") && (
                <p className="mt-4 text-sm font-medium text-amber-300/90">Root domains are not available yet. Remove this one and use a subdomain, like shop.{domain.name}.</p>
              )}
              <RecordTable records={domain.records} cloudflare={cloudflare} />
              {cloudflare ? (
                <p className="mt-3 flex items-start gap-2 text-xs font-medium text-white/45">
                  <FontAwesomeIcon icon={faCloud} className="mt-0.5 shrink-0 text-zinc-400" aria-hidden="true" />
                  <span>
                    <span className="font-bold text-white/80">Proxy status must be DNS only (grey cloud).</span> The orange cloud hides quickshop&apos;s address, so the check fails and your domain cannot get its HTTPS certificate.
                  </span>
                </p>
              ) : (
                dns?.provider.id === "other" && (
                  <p className="mt-3 text-xs font-medium text-white/35">If your DNS provider offers a proxy or CDN for these records, keep it off.</p>
                )
              )}
            </div>
          )}

          {check && (
            <ul key={`${check.routing.code}-${check.ownership.code}`} className="qs-fade mt-6 flex flex-col gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-4" role="status">
              <CheckRow title={ROUTING_TITLES[check.routing.code] ?? (check.routing.ok ? ROUTING_TITLES.ok : ROUTING_TITLES.missing)} result={check.routing} />
              <CheckRow title={OWNERSHIP_TITLES[check.ownership.code] ?? (check.ownership.ok ? OWNERSHIP_TITLES.ok : OWNERSHIP_TITLES.missing)} result={check.ownership} />
            </ul>
          )}

          {data.owned && data.allowed && (
            <div className="mt-6 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
              <button type="button" onClick={verify} disabled={Boolean(busy)} className={`${domain.verified || offer ? secondaryButton : primaryButton} qs-press`}>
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
