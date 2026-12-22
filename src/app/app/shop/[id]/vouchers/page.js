"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useSession, signIn } from "next-auth/react";
import Link from "next/link";
import { useToast } from "@/components/ToastContext";
import { useT } from "@/components/i18n/I18nProvider";
import ConfirmDialog from "@/components/ConfirmDialog";
import { RowSkeleton } from "@/components/Skeleton";
import { Badge, EmptyState, ErrorState, PageHeader, Panel, RedirectingNotice, chipClass, focusRing, iconButton, iconDangerButton, inputBase, pageClass, primaryButton, shakeClass } from "@/components/dash/ui";
import { copyText } from "@/lib/clipboard";
import { msg } from "@/lib/msg";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCopy, faTrash, faTicket, faBox, faPlus } from "@fortawesome/free-solid-svg-icons";

const MAX_VOUCHERS = 50;

const FILTERS = [
  { key: "all", label: msg("All") },
  { key: "open", label: msg("Not redeemed") },
  { key: "redeemed", label: msg("Redeemed") },
];

export default function Vouchers() {
  const t = useT();
  const { data: session, status } = useSession();
  const { id } = useParams();
  const { toast } = useToast();

  const [products, setProducts] = useState([]);
  const [vouchers, setVouchers] = useState([]);
  const [loadState, setLoadState] = useState("loading");
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState("all");
  const [freshCodes, setFreshCodes] = useState([]);
  const [confirm, setConfirm] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") signIn("discord", { callbackUrl: window.location.href });
  }, [status]);

  const load = useCallback(() => {
    return Promise.all([
      fetch(`/api/shops/${id}/products`, { cache: "no-store" }).then((r) => r.json()),
      fetch(`/api/shops/${id}/vouchers`, { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([p, v]) => {
        if (p.error || v.error || !Array.isArray(p.products) || !Array.isArray(v.vouchers)) throw new Error("vouchers");
        setProducts(p.products);
        setProductId((current) => (p.products.some((item) => item.id === current) ? current : p.products[0]?.id || ""));
        setVouchers(v.vouchers);
        setLoadState("ready");
      })
      .catch(() => setLoadState("error"));
  }, [id]);

  useEffect(() => {
    if (status !== "authenticated" || !session?.user?.email) return;
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [status, session?.user?.email, load]);

  const create = async (event) => {
    event.preventDefault();
    if (busy) return;
    const count = Number(quantity);
    if (!productId) {
      setError(t("Pick a product first."));
      setAttempt((value) => value + 1);
      return;
    }
    if (!Number.isInteger(count) || count < 1 || count > MAX_VOUCHERS) {
      setError(t("Generate between 1 and {max} vouchers at a time.", { max: MAX_VOUCHERS }));
      setAttempt((value) => value + 1);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/shops/${id}/vouchers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, quantity: count }),
      });
      const data = await res.json();
      if (data.error) {
        setError(t.api(data.message, "Vouchers could not be generated."));
        setAttempt((value) => value + 1);
      } else {
        setFreshCodes(Array.isArray(data.codes) ? data.codes : []);
        const v = await fetch(`/api/shops/${id}/vouchers`, { cache: "no-store" }).then((r) => r.json()).catch(() => ({ error: true }));
        if (!v.error && Array.isArray(v.vouchers)) setVouchers(v.vouchers);
        setFilter("all");
        toast(t("Vouchers generated"), t.n(data.created, "{count} new voucher ready.", "{count} new vouchers ready."), { type: "success" });
      }
    } catch {
      setError(t("Vouchers could not be generated. Please try again."));
    }
    setBusy(false);
  };

  const copy = async (value, note = t("Voucher code copied to your clipboard.")) => {
    if (await copyText(value)) toast(t("Copied"), note);
    else toast(t("Could not copy"), t("Your browser blocked the clipboard."), { type: "error" });
  };

  const remove = async () => {
    if (!confirm || deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/vouchers/${confirm.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({ error: true }));
      if (!res.ok || data.error) throw new Error(data.message || "");
      setVouchers((prev) => prev.filter((item) => item.id !== confirm.id));
      toast(t("Voucher deleted"), t("{code} can no longer be redeemed.", { code: confirm.code }));
      setConfirm(null);
    } catch (failure) {
      toast(t("Could not delete the voucher"), t.api(failure?.message, "Please try again."), { type: "error" });
    }
    setDeleting(false);
  };

  if (status !== "authenticated") return <RedirectingNotice status={status} />;

  const redeemedCount = vouchers.filter((item) => item.redeemed).length;
  const visible = vouchers.filter((item) => (filter === "open" ? !item.redeemed : filter === "redeemed" ? item.redeemed : true));
  const fresh = new Set(freshCodes);

  return (
    <main className={pageClass}>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <PageHeader
          back={{ href: `/app/shop/${id}`, label: t("Shop") }}
          eyebrow={t("VOUCHERS")}
          title={t("One time product codes")}
          description={t("Each voucher is a single code that grants one product, free, when a player redeems it on your store page. Good for giveaways and rewards.")}
        />

        {loadState === "loading" ? (
          <div className="mt-4 grid gap-2" role="status" aria-label={t("Loading vouchers")}>
            <RowSkeleton />
            <RowSkeleton />
            <RowSkeleton />
          </div>
        ) : loadState === "error" ? (
          <div className="mt-4">
            <ErrorState title={t("Vouchers could not be loaded")} text={t("Check your connection and try again.")} onRetry={() => { setLoadState("loading"); load(); }} />
          </div>
        ) : products.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon={faBox}
              title={t("Add a product first")}
              text={t("Vouchers grant a product, so your shop needs at least one.")}
              action={<Link href={`/app/shop/${id}/products/new`} className={primaryButton}>{t("Add a product")}</Link>}
            />
          </div>
        ) : (
          <>
            <Panel title={t("Generate vouchers")} className="qs-rise mt-4">
              <form onSubmit={create} noValidate className={`mt-5 grid grid-cols-[1fr_6rem] items-end gap-3 sm:grid-cols-[1fr_7rem_auto] ${error ? shakeClass(attempt) : ""}`}>
                <label className="col-span-2 sm:col-span-1">
                  <span className="text-xs font-bold text-white/60">{t("Product")}</span>
                  <select value={productId} onChange={(e) => setProductId(e.target.value)} className={`mt-1.5 ${inputBase} py-2.5`}>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="text-xs font-bold text-white/60">{t("How many")}</span>
                  <input
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value.replace(/[^0-9]/g, "").slice(0, 2))}
                    inputMode="numeric"
                    aria-describedby="voucher-max"
                    className={`mt-1.5 ${inputBase} py-2.5`}
                  />
                </label>
                <button type="submit" disabled={busy} className={`${primaryButton} qs-press py-2.5`}>
                  {busy ? <span className="loader-sm" aria-hidden="true" /> : <FontAwesomeIcon icon={faPlus} className="text-xs" aria-hidden="true" />}
                  {t("Generate")}
                </button>
              </form>
              <p id="voucher-max" className="mt-2 text-xs font-medium text-white/30">{t("Up to {max} at a time.", { max: MAX_VOUCHERS })}</p>
              {error && (
                <p key={attempt} role="alert" className="qs-error-in mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300">
                  {error}
                </p>
              )}
              {freshCodes.length > 1 && (
                <button key={freshCodes[0]} type="button" onClick={() => copy(freshCodes.join("\n"), t.n(freshCodes.length, "{count} new codes copied to your clipboard.", "{count} new codes copied to your clipboard."))} className={`qs-swap mt-4 inline-flex items-center gap-2 rounded text-xs font-bold text-purple-300 hover:text-white ${focusRing}`}>
                  <FontAwesomeIcon icon={faCopy} aria-hidden="true" />
                  {t("Copy all {count} new codes", { count: freshCodes.length })}
                </button>
              )}
            </Panel>

            {vouchers.length === 0 ? (
              <EmptyState icon={faTicket} title={t("No vouchers yet")} text={t("Generate a batch above. Each code works once.")} />
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div role="group" aria-label={t("Filter vouchers")} className="flex flex-wrap gap-1.5">
                    {FILTERS.map((option) => {
                      const count = option.key === "all" ? vouchers.length : option.key === "redeemed" ? redeemedCount : vouchers.length - redeemedCount;
                      return (
                        <button
                          key={option.key}
                          type="button"
                          aria-pressed={filter === option.key}
                          onClick={() => setFilter(option.key)}
                          className={chipClass(filter === option.key)}
                        >
                          {t(option.label)} <span className="tabular-nums text-white/40">{count}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {visible.length === 0 ? (
                  <EmptyState icon={faTicket} title={t("Nothing in this filter")} text={t("Try another filter.")} />
                ) : (
                  <ul className="grid gap-2">
                    {visible.map((v, index) => (
                      <li
                        key={v.id}
                        style={{ "--i": Math.min(index, 10) }}
                        className={`${fresh.has(v.code) ? "qs-pop border-purple-500/50" : "qs-rise border-white/[0.08]"} flex items-center justify-between gap-3 rounded-xl border qs-surface p-4 transition-colors duration-200 hover:border-purple-500/40`}
                      >
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-2">
                            <span className={`truncate font-mono text-sm font-bold ${v.redeemed ? "text-white/45 line-through decoration-white/20" : "text-white"}`}>{v.code}</span>
                            {v.redeemed ? <Badge tone="muted">{t("Redeemed")}</Badge> : <Badge tone="success">{t("Ready")}</Badge>}
                            {fresh.has(v.code) && <Badge tone="pro">{t("New")}</Badge>}
                          </p>
                          <p className="mt-1 truncate text-xs font-medium text-white/35">
                            {v.product}
                            {v.redeemed && v.redeemed_by ? ` · ${t("by {player}", { player: v.redeemed_by })}` : ""}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {!v.redeemed && (
                            <button type="button" onClick={() => copy(v.code)} aria-label={t("Copy {code}", { code: v.code })} title={t("Copy")} className={iconButton}>
                              <FontAwesomeIcon icon={faCopy} />
                            </button>
                          )}
                          <button type="button" onClick={() => setConfirm(v)} aria-label={t("Delete {code}", { code: v.code })} title={t("Delete")} className={iconDangerButton}>
                            <FontAwesomeIcon icon={faTrash} />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirm)}
        title={t("Delete this voucher?")}
        confirmLabel={t("Delete voucher")}
        cancelLabel={t("Keep it")}
        danger
        busy={deleting}
        onConfirm={remove}
        onCancel={() => setConfirm(null)}
      >
        {confirm?.redeemed
          ? t("{code} is removed from this list. The player keeps what they redeemed.", { code: <span className="font-mono font-bold text-white">{confirm?.code}</span> })
          : t("{code} can no longer be redeemed. This cannot be undone.", { code: <span className="font-mono font-bold text-white">{confirm?.code}</span> })}
      </ConfirmDialog>
    </main>
  );
}
