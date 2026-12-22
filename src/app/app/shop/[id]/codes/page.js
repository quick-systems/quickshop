"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { useParams } from "next/navigation";
import { useSession, signIn } from "next-auth/react";
import { useToast } from "@/components/ToastContext";
import { useT } from "@/components/i18n/I18nProvider";
import ConfirmDialog from "@/components/ConfirmDialog";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCopy, faTrash, faPen, faCheck, faXmark, faTags, faPlus } from "@fortawesome/free-solid-svg-icons";
import { RowSkeleton } from "@/components/Skeleton";
import { Badge, EmptyState, ErrorState, PageHeader, Panel, RedirectingNotice, iconButton, iconDangerButton, inputBase, pageClass, primaryButton, shakeClass } from "@/components/dash/ui";
import { MAX_CODE_LENGTH, parseNewCode, promoStatus, usagePercent } from "@/lib/promo-code-form";
import { copyText } from "@/lib/clipboard";
import { msg } from "@/lib/msg";

const STATUS = {
    active: { label: msg("Active"), tone: "success" },
    expired: { label: msg("Expired"), tone: "muted" },
    used_up: { label: msg("Used up"), tone: "warning" },
};

const smallInput = "h-9 rounded-lg border border-white/[0.08] bg-white/5 px-2 text-center text-sm font-bold text-white outline-none placeholder:text-white/25 focus:border-purple-500/60 focus-visible:ring-2 focus-visible:ring-purple-500/30";

export default function Codes() {
    const t = useT();
    const { data: session, status } = useSession();
    const { id } = useParams();
    const { toast } = useToast();
    const formId = useId();

    const [codes, setCodes] = useState([]);
    const [loadState, setLoadState] = useState("loading");
    const [code, setCode] = useState("");
    const [discount, setDiscount] = useState("");
    const [limit, setLimit] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const [attempt, setAttempt] = useState(0);
    const [editingId, setEditingId] = useState(null);
    const [editDiscount, setEditDiscount] = useState("");
    const [editLimit, setEditLimit] = useState("");
    const [confirm, setConfirm] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [now] = useState(() => Date.now());

    useEffect(() => {
        if (status === "unauthenticated") signIn("discord", { callbackUrl: window.location.href });
    }, [status]);

    const load = useCallback(() => {
        return fetch(`/api/shops/${id}/codes`, { cache: "no-store" })
            .then((res) => res.json())
            .then((data) => {
                if (data.error || !Array.isArray(data.codes)) throw new Error("codes");
                setCodes(data.codes);
                setLoadState("ready");
            })
            .catch(() => setLoadState("error"));
    }, [id]);

    useEffect(() => {
        if (status !== "authenticated" || !session?.user?.email) return;
        const timer = setTimeout(load, 0);
        return () => clearTimeout(timer);
    }, [status, session?.user?.email, load]);

    const copyCode = async (value) => {
        if (await copyText(value)) toast(t("Copied"), t("Promo code copied to your clipboard."));
        else toast(t("Could not copy"), t("Your browser blocked the clipboard."), { type: "error" });
    };

    const createCode = async (event) => {
        event.preventDefault();
        if (busy) return;
        const parsed = parseNewCode({ code, discount: discount === "" ? NaN : Number(discount), usageLimit: limit === "" ? undefined : Number(limit) });
        if (parsed.error) {
            setError(parsed.error);
            setAttempt((value) => value + 1);
            return;
        }
        setBusy(true);
        setError(null);
        try {
            const res = await fetch(`/api/shops/${id}/codes`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ code: parsed.code, discount: parsed.discount, usageLimit: parsed.usageLimit ?? undefined }),
            });
            const data = await res.json();
            if (data.error) {
                setError(data.message || msg("The code could not be created."));
                setAttempt((value) => value + 1);
            } else {
                setCodes((prev) => [
                    ...prev,
                    {
                        id: data.code.id,
                        value: data.code.code,
                        discount: data.code.discountPercent,
                        used_count: data.code.usedCount ?? 0,
                        usage_limit: data.code.usageLimit ?? null,
                        expires_at: data.code.expiresAt ?? null,
                        fresh: true,
                    },
                ]);
                setCode("");
                setDiscount("");
                setLimit("");
                toast(t("Code created"), t("{code} works in your store right away.", { code: data.code.code }), { type: "success" });
            }
        } catch {
            setError(msg("The code could not be created. Please try again."));
        }
        setBusy(false);
    };

    const startEdit = (item) => {
        setEditingId(item.id);
        setEditDiscount(String(item.discount));
        setEditLimit(item.usage_limit ? String(item.usage_limit) : "");
    };

    const saveEdit = async (codeId) => {
        if (busy) return;
        setBusy(true);
        try {
            const res = await fetch(`/api/codes/${codeId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    discount: Number(editDiscount),
                    usageLimit: editLimit === "" ? null : Number(editLimit),
                }),
            });
            const data = await res.json();
            if (data.error) {
                toast(t("Could not save"), t.api(data.message, "Please try again."), { type: "error" });
            } else {
                setCodes((prev) => prev.map((item) => (item.id === codeId ? { ...item, discount: data.code.discount, usage_limit: data.code.usage_limit, used_count: data.code.used_count ?? item.used_count } : item)));
                setEditingId(null);
                toast(t("Code updated"), t("Your changes are live."), { type: "success" });
            }
        } catch {
            toast(t("Could not save"), t("Please try again."), { type: "error" });
        }
        setBusy(false);
    };

    const deleteCode = async () => {
        if (!confirm || deleting) return;
        setDeleting(true);
        try {
            const res = await fetch(`/api/codes/${confirm.id}`, { method: "DELETE" });
            const data = await res.json().catch(() => ({ error: true }));
            if (!res.ok || data.error) throw new Error(data.message || "");
            setCodes((prev) => prev.filter((item) => item.id !== confirm.id));
            toast(t("Code deleted"), t("{code} no longer works.", { code: confirm.value }));
            setConfirm(null);
        } catch (failure) {
            toast(t("Could not delete the code"), t.api(failure?.message, "Please try again."), { type: "error" });
        }
        setDeleting(false);
    };

    if (status !== "authenticated") return <RedirectingNotice status={status} />;

    const counts = codes.reduce((acc, item) => {
        const key = promoStatus(item, now);
        acc[key] = (acc[key] ?? 0) + 1;
        return acc;
    }, {});

    return (
        <main className={pageClass}>
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
                <PageHeader
                    back={{ href: `/app/shop/${id}`, label: t("Shop") }}
                    eyebrow={t("PROMO CODES")}
                    title={t("Discounts for your players")}
                    description={t("A code takes a percentage off the whole basket at checkout. Set a usage limit to keep it exclusive.")}
                />

                <Panel
                    title={t("New code")}
                    className="qs-rise mt-4"
                    actions={
                        <span className="inline-flex items-center gap-2 rounded-lg border border-dashed border-purple-500/40 bg-purple-500/[0.06] px-3 py-1.5" aria-hidden="true">
                            <span className={`max-w-40 truncate font-mono text-sm font-bold transition-colors duration-200 ${code ? "text-white" : "text-white/30"}`}>{code || "SUMMER20"}</span>
                            <span key={discount} className={`qs-swap inline-block rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${discount ? "bg-purple-500/25 text-purple-100" : "bg-white/5 text-white/30"}`}>
                                -{discount || "20"}%
                            </span>
                        </span>
                    }
                >
                    <form id={formId} onSubmit={createCode} noValidate className={`mt-5 grid grid-cols-2 gap-3 sm:grid-cols-[1fr_7rem_10rem_auto] sm:items-end ${error ? shakeClass(attempt) : ""}`}>
                        <label className="col-span-2 sm:col-span-1">
                            <span className="text-xs font-bold text-white/60">{t("Code")}</span>
                            <input
                                value={code}
                                maxLength={MAX_CODE_LENGTH}
                                onChange={(e) => {
                                    setCode(e.target.value.toUpperCase().replace(/\s+/g, ""));
                                    if (error) setError(null);
                                }}
                                placeholder="SUMMER20"
                                autoComplete="off"
                                spellCheck={false}
                                className={`mt-1.5 ${inputBase} py-2.5 font-mono`}
                            />
                        </label>
                        <label>
                            <span className="text-xs font-bold text-white/60">{t("Discount %")}</span>
                            <input
                                value={discount}
                                onChange={(e) => setDiscount(e.target.value.replace(/[^0-9]/g, "").slice(0, 3))}
                                placeholder="20"
                                inputMode="numeric"
                                className={`mt-1.5 ${inputBase} py-2.5`}
                            />
                        </label>
                        <label>
                            <span className="text-xs font-bold text-white/60">{t("Max uses")}</span>
                            <input
                                value={limit}
                                onChange={(e) => setLimit(e.target.value.replace(/[^0-9]/g, "").slice(0, 7))}
                                placeholder={t("No limit")}
                                inputMode="numeric"
                                className={`mt-1.5 ${inputBase} py-2.5`}
                            />
                        </label>
                        <button type="submit" disabled={busy} className={`${primaryButton} qs-press col-span-2 py-2.5 sm:col-span-1`}>
                            {busy && !editingId ? <span className="loader-sm" aria-hidden="true" /> : <FontAwesomeIcon icon={faPlus} className="text-xs" aria-hidden="true" />}
                            {t("Add code")}
                        </button>
                    </form>
                    {error && (
                        <p key={attempt} role="alert" className="qs-error-in mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300">
                            {t.api(error)}
                        </p>
                    )}
                </Panel>

                {loadState === "ready" && codes.length > 0 && (
                    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-white/40" aria-live="polite">
                        <span>{t.n(codes.length, "{count} code", "{count} codes")}</span>
                        {counts.active ? <span className="text-emerald-300/80">{t.n(counts.active, "{count} active", "{count} active")}</span> : null}
                        {counts.used_up ? <span className="text-amber-300/80">{t.n(counts.used_up, "{count} used up", "{count} used up")}</span> : null}
                        {counts.expired ? <span>{t.n(counts.expired, "{count} expired", "{count} expired")}</span> : null}
                    </p>
                )}

                {loadState === "loading" ? (
                    <div className="grid gap-2" role="status" aria-label={t("Loading promo codes")}>
                        <RowSkeleton />
                        <RowSkeleton />
                        <RowSkeleton />
                    </div>
                ) : loadState === "error" ? (
                    <ErrorState title={t("Promo codes could not be loaded")} text={t("Check your connection and try again.")} onRetry={() => { setLoadState("loading"); load(); }} />
                ) : codes.length === 0 ? (
                    <EmptyState icon={faTags} title={t("No promo codes yet")} text={t("Create your first code above, then share it on your Discord or in game.")} />
                ) : (
                    <ul className="grid gap-2">
                        {codes.map((item, index) => {
                            const state = promoStatus(item, now);
                            const percent = usagePercent(item);
                            const editing = editingId === item.id;
                            return (
                                <li
                                    key={item.id}
                                    style={{ "--i": Math.min(index, 10) }}
                                    className={`${item.fresh ? "qs-pop border-purple-500/50" : "qs-rise border-white/[0.08]"} rounded-xl border qs-surface p-4 transition-colors duration-200 hover:border-purple-500/40`}
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="flex flex-wrap items-center gap-2">
                                                <span className={`truncate font-mono text-sm font-bold ${state === "active" ? "text-white" : "text-white/50"}`}>{item.value}</span>
                                                <Badge tone={STATUS[state].tone}>{t(STATUS[state].label)}</Badge>
                                            </p>
                                            <p className="mt-1 text-xs font-medium text-white/35">
                                                {item.usage_limit
                                                    ? t.n(item.usage_limit, "{used} of {count} uses", "{used} of {count} uses", { used: item.used_count })
                                                    : t.n(item.used_count, "{count} use, no limit", "{count} uses, no limit")}
                                                {item.expires_at
                                                    ? ` · ${state === "expired" ? t("expired {date}", { date: new Date(item.expires_at).toLocaleDateString() }) : t("expires {date}", { date: new Date(item.expires_at).toLocaleDateString() })}`
                                                    : ""}
                                            </p>
                                        </div>

                                        {editing ? (
                                            <div className="flex shrink-0 items-center gap-2">
                                                <label className="flex items-center gap-1 text-[11px] font-bold text-white/40">
                                                    <span className="sr-only">{t("Discount percent")}</span>
                                                    <input value={editDiscount} onChange={(e) => setEditDiscount(e.target.value.replace(/[^0-9]/g, "").slice(0, 3))} inputMode="numeric" className={`${smallInput} w-14`} />
                                                    %
                                                </label>
                                                <label>
                                                    <span className="sr-only">{t("Usage limit, empty for no limit")}</span>
                                                    <input value={editLimit} onChange={(e) => setEditLimit(e.target.value.replace(/[^0-9]/g, "").slice(0, 7))} inputMode="numeric" placeholder={t("No limit")} className={`${smallInput} w-20 text-xs`} />
                                                </label>
                                                <button type="button" onClick={() => saveEdit(item.id)} disabled={busy} aria-label={t("Save {code}", { code: item.value })} className={`${iconButton} border-purple-500/40 text-purple-300`}>
                                                    <FontAwesomeIcon icon={faCheck} />
                                                </button>
                                                <button type="button" onClick={() => setEditingId(null)} aria-label={t("Cancel editing")} className={iconButton}>
                                                    <FontAwesomeIcon icon={faXmark} />
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="flex shrink-0 items-center gap-2">
                                                <span className="rounded-full border border-purple-500/40 px-3 py-1 text-sm font-bold tabular-nums text-purple-300">-{item.discount}%</span>
                                                <button type="button" onClick={() => copyCode(item.value)} aria-label={t("Copy {code}", { code: item.value })} title={t("Copy")} className={iconButton}>
                                                    <FontAwesomeIcon icon={faCopy} />
                                                </button>
                                                <button type="button" onClick={() => startEdit(item)} aria-label={t("Edit {code}", { code: item.value })} title={t("Edit")} className={iconButton}>
                                                    <FontAwesomeIcon icon={faPen} />
                                                </button>
                                                <button type="button" onClick={() => setConfirm(item)} aria-label={t("Delete {code}", { code: item.value })} title={t("Delete")} className={iconDangerButton}>
                                                    <FontAwesomeIcon icon={faTrash} />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                    {percent !== null && (
                                        <div className={`qs-xp mt-3 ${percent >= 100 ? "qs-xp-full" : ""}`} role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={t("{code} usage", { code: item.value })}>
                                            <div className="transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${percent}%` }} />
                                        </div>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>

            <ConfirmDialog
                open={Boolean(confirm)}
                title={t("Delete this code?")}
                confirmLabel={t("Delete code")}
                cancelLabel={t("Keep it")}
                danger
                busy={deleting}
                onConfirm={deleteCode}
                onCancel={() => setConfirm(null)}
            >
                {t("{code} stops working for your players right away. Orders that already used it keep their discount. This cannot be undone.", {
                    code: <span className="font-mono font-bold text-white">{confirm?.value}</span>,
                })}
            </ConfirmDialog>
        </main>
    );
}
