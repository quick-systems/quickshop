"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { useSession, signIn } from "next-auth/react";
import { useToast } from "@/components/ToastContext";
import { useT } from "@/components/i18n/I18nProvider";
import ConfirmDialog from "@/components/ConfirmDialog";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCopy, faTrash, faPen, faTags, faPlus, faChevronDown } from "@fortawesome/free-solid-svg-icons";
import { RowSkeleton } from "@/components/Skeleton";
import {
    Badge,
    EmptyState,
    ErrorState,
    PageHeader,
    Panel,
    RedirectingNotice,
    Switch,
    chipClass,
    fieldLabel,
    iconButton,
    iconDangerButton,
    inputBase,
    pageClass,
    primaryButton,
    secondaryButton,
    segmentClass,
    segmentGroup,
    shakeClass,
} from "@/components/dash/ui";
import { PlanLock, UpgradePrompt, isPlanDenial } from "@/components/dash/UpgradePrompt";
import { MAX_CODE_LENGTH, parseCodeFields, parseCodeName, promoStatus, usagePercent } from "@/lib/promo-code-form";
import { advancedRulesUsed } from "@/lib/promo-rules";
import { formatMoney, priceRange } from "@/lib/currencies";
import { copyText } from "@/lib/clipboard";
import { msg } from "@/lib/msg";

const STATUS = {
    active: { label: msg("Active"), tone: "success" },
    scheduled: { label: msg("Scheduled"), tone: "info" },
    expired: { label: msg("Expired"), tone: "muted" },
    used_up: { label: msg("Used up"), tone: "warning" },
};

const EMPTY_FORM = {
    code: "",
    kind: "percent",
    discount: "",
    amountOff: "",
    limit: "",
    expiresAt: "",
    startsAt: "",
    minCart: "",
    perBuyerLimit: "",
    productIds: [],
    categoryIds: [],
    stackWithSales: true,
};

// A datetime-local input shows the seller's own clock; the API stores the instant in UTC.
function toLocalInput(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function fromLocalInput(value) {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toISOString();
}

const numeric = (value, decimals = false) => (decimals ? value.replace(/[^0-9.,]/g, "").slice(0, 12) : value.replace(/[^0-9]/g, "").slice(0, 7));

function formOf(item) {
    const rules = item.rules ?? null;
    return {
        code: item.value,
        kind: rules?.amountOff != null ? "amount" : "percent",
        discount: rules?.amountOff != null ? "" : String(item.discount ?? ""),
        amountOff: rules?.amountOff != null ? String(rules.amountOff) : "",
        limit: item.usage_limit ? String(item.usage_limit) : "",
        expiresAt: toLocalInput(item.expires_at),
        startsAt: toLocalInput(rules?.startsAt),
        minCart: rules?.minCart ? String(rules.minCart) : "",
        perBuyerLimit: rules?.perBuyerLimit ? String(rules.perBuyerLimit) : "",
        productIds: Array.isArray(rules?.productIds) ? rules.productIds : [],
        categoryIds: Array.isArray(rules?.categoryIds) ? rules.categoryIds : [],
        stackWithSales: rules ? rules.stackWithSales === true : true,
    };
}

/** The body the codes API takes: every field, so an edit saves exactly what the form shows. */
function payloadOf(form) {
    return {
        kind: form.kind,
        ...(form.kind === "percent" ? { discount: form.discount === "" ? null : Number(form.discount) } : { amountOff: form.amountOff }),
        usageLimit: form.limit === "" ? null : Number(form.limit),
        expiresAt: fromLocalInput(form.expiresAt),
        startsAt: fromLocalInput(form.startsAt),
        minCart: form.minCart === "" ? null : form.minCart,
        perBuyerLimit: form.perBuyerLimit === "" ? null : Number(form.perBuyerLimit),
        productIds: form.productIds,
        categoryIds: form.categoryIds,
        stackWithSales: form.stackWithSales,
    };
}

const advancedInForm = (form) =>
    form.kind === "amount" || Boolean(form.startsAt || form.minCart || form.perBuyerLimit || form.productIds.length || form.categoryIds.length || !form.stackWithSales);

export default function Codes() {
    const t = useT();
    const { data: session, status } = useSession();
    const { id } = useParams();
    const { toast } = useToast();
    const formId = useId();
    const panelRef = useRef(null);

    const [codes, setCodes] = useState([]);
    const [catalog, setCatalog] = useState({ currency: "PLN", canEdit: false, products: [], categories: [] });
    const [plan, setPlan] = useState({ advanced: true, plan: null });
    const [loadState, setLoadState] = useState("loading");
    const [form, setForm] = useState(EMPTY_FORM);
    const [editingId, setEditingId] = useState(null);
    const [showAdvanced, setShowAdvanced] = useState(false);
    const [productQuery, setProductQuery] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const [denial, setDenial] = useState(null);
    const [attempt, setAttempt] = useState(0);
    const [confirm, setConfirm] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [now] = useState(() => Date.now());

    useEffect(() => {
        if (status === "unauthenticated") signIn("discord", { callbackUrl: window.location.href });
    }, [status]);

    const load = useCallback(() => {
        const codesRequest = fetch(`/api/shops/${id}/codes`, { cache: "no-store" }).then((res) => res.json());
        // The plan only decides which controls carry a lock; the API checks it again on every save.
        const planRequest = fetch(`/api/shops/${id}/entitlements`, { cache: "no-store" })
            .then((res) => res.json())
            .catch(() => null);
        return Promise.all([codesRequest, planRequest])
            .then(([data, entitlements]) => {
                if (data.error || !Array.isArray(data.codes)) throw new Error("codes");
                setCodes(data.codes);
                setCatalog({
                    currency: data.currency || "PLN",
                    canEdit: data.can_edit !== false,
                    products: Array.isArray(data.products) ? data.products : [],
                    categories: Array.isArray(data.categories) ? data.categories : [],
                });
                if (entitlements && !entitlements.error && entitlements.features) {
                    setPlan({ advanced: entitlements.features.advancedCoupons === true, plan: entitlements.plan ?? null });
                }
                setLoadState("ready");
            })
            .catch(() => setLoadState("error"));
    }, [id]);

    useEffect(() => {
        if (status !== "authenticated" || !session?.user?.email) return;
        const timer = setTimeout(load, 0);
        return () => clearTimeout(timer);
    }, [status, session?.user?.email, load]);

    const productNames = useMemo(() => new Map(catalog.products.map((product) => [product.id, product.name])), [catalog.products]);
    const categoryNames = useMemo(() => new Map(catalog.categories.map((category) => [category.id, category.name])), [catalog.categories]);
    const shownProducts = useMemo(() => {
        const query = productQuery.trim().toLowerCase();
        return query ? catalog.products.filter((product) => product.name.toLowerCase().includes(query)) : catalog.products;
    }, [catalog.products, productQuery]);

    const money = (amount) => formatMoney(Number(amount), catalog.currency);
    const dateText = (value) => t.date(value, { day: "numeric", month: "short", year: "numeric" });

    const set = (key, value) => {
        setForm((prev) => ({ ...prev, [key]: value }));
        if (error) setError(null);
    };
    const toggleId = (key, value) => set(key, form[key].includes(value) ? form[key].filter((item) => item !== value) : [...form[key], value]);

    const resetForm = () => {
        setForm(EMPTY_FORM);
        setEditingId(null);
        setShowAdvanced(false);
        setProductQuery("");
        setError(null);
        setDenial(null);
    };

    const startEdit = (item) => {
        const next = formOf(item);
        setForm(next);
        setEditingId(item.id);
        setShowAdvanced(advancedInForm(next));
        setError(null);
        setDenial(null);
        panelRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    };

    const fail = (message) => {
        setError(message);
        setAttempt((value) => value + 1);
    };

    const submit = async (event) => {
        event.preventDefault();
        if (busy) return;
        const name = editingId ? { code: form.code } : parseCodeName(form.code);
        if (name.error) return fail(name.error);
        const body = payloadOf(form);
        const current = editingId ? codes.find((item) => item.id === editingId) : null;
        const checked = parseCodeFields(body, {
            prices: priceRange(catalog.currency),
            current: current ? { discountPercent: current.discount, usageLimit: current.usage_limit, expiresAt: current.expires_at, rules: current.rules } : null,
        });
        if (checked.error) return fail(checked.error);

        setBusy(true);
        setError(null);
        setDenial(null);
        try {
            const res = await fetch(editingId ? `/api/codes/${editingId}` : `/api/shops/${id}/codes`, {
                method: editingId ? "PATCH" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(editingId ? body : { code: name.code, ...body }),
            });
            const data = await res.json();
            if (isPlanDenial(data)) {
                setDenial(data);
                setShowAdvanced(true);
            } else if (data.error) {
                fail(data.message || msg("The code could not be saved."));
            } else if (editingId) {
                setCodes((prev) => prev.map((item) => (item.id === editingId ? { ...item, ...data.code, orders: item.orders, revenue: item.revenue, discounted: item.discounted } : item)));
                resetForm();
                toast(t("Code updated"), t("Your changes are live."), { type: "success" });
            } else {
                setCodes((prev) => [...prev, { ...data.code, fresh: true }]);
                resetForm();
                toast(t("Code created"), t("{code} works in your store right away.", { code: data.code.value }), { type: "success" });
            }
        } catch {
            fail(msg("The code could not be saved. Please try again."));
        }
        setBusy(false);
    };

    const copyCode = async (value) => {
        if (await copyText(value)) toast(t("Copied"), t("Promo code copied to your clipboard."));
        else toast(t("Could not copy"), t("Your browser blocked the clipboard."), { type: "error" });
    };

    const deleteCode = async () => {
        if (!confirm || deleting) return;
        setDeleting(true);
        try {
            const res = await fetch(`/api/codes/${confirm.id}`, { method: "DELETE" });
            const data = await res.json().catch(() => ({ error: true }));
            if (!res.ok || data.error) throw new Error(data.message || "");
            setCodes((prev) => prev.filter((item) => item.id !== confirm.id));
            if (editingId === confirm.id) resetForm();
            toast(t("Code deleted"), t("{code} no longer works.", { code: confirm.value }));
            setConfirm(null);
        } catch (failure) {
            toast(t("Could not delete the code"), t.api(failure?.message, "Please try again."), { type: "error" });
        }
        setDeleting(false);
    };

    /** A code's rules in plain words: "10% off Ranks · min 20.00 zł · 1 per player · ends 31 Dec 2026". */
    const describe = (item, state) => {
        const rules = item.rules ?? null;
        const parts = [];
        const discount = rules?.amountOff != null ? money(rules.amountOff) : `${item.discount}%`;
        const names = [
            ...(rules?.categoryIds ?? []).map((value) => categoryNames.get(value)).filter(Boolean),
            ...(rules?.productIds ?? []).map((value) => productNames.get(value)).filter(Boolean),
        ];
        const restricted = (rules?.categoryIds?.length ?? 0) + (rules?.productIds?.length ?? 0) > 0;
        if (!restricted) parts.push(t("{discount} off everything", { discount }));
        else if (!names.length) parts.push(t("{discount} off selected items", { discount }));
        else if (names.length <= 2) parts.push(t("{discount} off {items}", { discount, items: names.join(", ") }));
        else parts.push(t("{discount} off {items} and {count} more", { discount, items: names.slice(0, 2).join(", "), count: names.length - 2 }));
        if (rules?.minCart) parts.push(t("min {amount}", { amount: money(rules.minCart) }));
        if (rules?.perBuyerLimit) parts.push(t.n(rules.perBuyerLimit, "{count} per player", "{count} per player"));
        if (rules && rules.stackWithSales !== true) parts.push(t("not on sale items"));
        if (rules?.startsAt && state === "scheduled") parts.push(t("starts {date}", { date: dateText(rules.startsAt) }));
        if (item.expires_at) parts.push(state === "expired" ? t("expired {date}", { date: dateText(item.expires_at) }) : t("ends {date}", { date: dateText(item.expires_at) }));
        return parts.join(" · ");
    };

    if (status !== "authenticated") return <RedirectingNotice status={status} />;

    const counts = codes.reduce((acc, item) => {
        const key = promoStatus(item, now);
        acc[key] = (acc[key] ?? 0) + 1;
        return acc;
    }, {});
    const editing = editingId ? codes.find((item) => item.id === editingId) : null;
    const locked = !plan.advanced;
    const previewDiscount = form.kind === "amount" ? (form.amountOff ? money(form.amountOff.replace(",", ".")) : money(5)) : `${form.discount || "20"}%`;

    return (
        <main className={pageClass}>
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
                <PageHeader
                    back={{ href: `/app/shop/${id}`, label: t("Shop") }}
                    eyebrow={t("PROMO CODES")}
                    title={t("Discounts for your players")}
                    description={t("A code takes a percentage or a fixed amount off at checkout. Limits, dates and rules keep it exclusive.")}
                />

                {loadState === "ready" && catalog.canEdit && (
                    <div ref={panelRef} className="scroll-mt-24">
                        <Panel
                            title={editing ? t("Edit {code}", { code: editing.value }) : t("New code")}
                            className="qs-rise mt-4"
                            actions={
                                <span className="inline-flex items-center gap-2 rounded-lg border border-dashed border-purple-500/40 bg-purple-500/[0.06] px-3 py-1.5" aria-hidden="true">
                                    <span className={`max-w-40 truncate font-mono text-sm font-bold transition-colors duration-200 ${form.code ? "text-white" : "text-white/30"}`}>{form.code || "SUMMER20"}</span>
                                    <span key={previewDiscount} className={`qs-swap inline-block rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${form.discount || form.amountOff ? "bg-purple-500/25 text-purple-100" : "bg-white/5 text-white/30"}`}>
                                        -{previewDiscount}
                                    </span>
                                </span>
                            }
                        >
                            <form id={formId} onSubmit={submit} noValidate className={`mt-5 grid gap-4 ${error ? shakeClass(attempt) : ""}`}>
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <label>
                                        <span className={fieldLabel}>{t("Code")}</span>
                                        <input
                                            value={form.code}
                                            maxLength={MAX_CODE_LENGTH}
                                            disabled={Boolean(editingId)}
                                            onChange={(e) => set("code", e.target.value.toUpperCase().replace(/\s+/g, ""))}
                                            placeholder="SUMMER20"
                                            autoComplete="off"
                                            spellCheck={false}
                                            className={`mt-1.5 ${inputBase} py-2.5 font-mono disabled:opacity-60`}
                                        />
                                    </label>
                                    <div>
                                        <span className={fieldLabel} id={`${formId}-kind`}>{t("Discount")}</span>
                                        <div className="mt-1.5 flex items-center gap-2">
                                            <div role="radiogroup" aria-labelledby={`${formId}-kind`} className={segmentGroup}>
                                                <button type="button" role="radio" aria-checked={form.kind === "percent"} onClick={() => set("kind", "percent")} className={segmentClass(form.kind === "percent")}>
                                                    {t("Percent")}
                                                </button>
                                                <button type="button" role="radio" aria-checked={form.kind === "amount"} onClick={() => set("kind", "amount")} className={segmentClass(form.kind === "amount")}>
                                                    {t("Fixed amount")}
                                                </button>
                                            </div>
                                            {locked && form.kind === "amount" && <PlanLock plan="PRO" />}
                                        </div>
                                    </div>
                                    {form.kind === "percent" ? (
                                        <label>
                                            <span className={fieldLabel}>{t("Discount %")}</span>
                                            <input value={form.discount} onChange={(e) => set("discount", numeric(e.target.value).slice(0, 3))} placeholder="20" inputMode="numeric" className={`mt-1.5 ${inputBase} py-2.5`} />
                                        </label>
                                    ) : (
                                        <label>
                                            <span className={fieldLabel}>{t("Amount off ({currency})", { currency: catalog.currency })}</span>
                                            <input value={form.amountOff} onChange={(e) => set("amountOff", numeric(e.target.value, true))} placeholder="5" inputMode="decimal" className={`mt-1.5 ${inputBase} py-2.5`} />
                                        </label>
                                    )}
                                    <label>
                                        <span className={fieldLabel}>{t("Max uses")}</span>
                                        <input value={form.limit} onChange={(e) => set("limit", numeric(e.target.value))} placeholder={t("No limit")} inputMode="numeric" className={`mt-1.5 ${inputBase} py-2.5`} />
                                    </label>
                                    <label className="sm:col-span-2">
                                        <span className={fieldLabel}>{t("Ends")}</span>
                                        <input type="datetime-local" value={form.expiresAt} onChange={(e) => set("expiresAt", e.target.value)} className={`mt-1.5 ${inputBase} py-2.5 [color-scheme:dark]`} />
                                        <span className="mt-1 block text-[11px] text-white/35">{t("In your time zone. Leave empty to keep the code until you delete it.")}</span>
                                    </label>
                                </div>

                                <div className="rounded-xl border border-white/[0.08] bg-white/[0.02]">
                                    <button
                                        type="button"
                                        aria-expanded={showAdvanced}
                                        aria-controls={`${formId}-advanced`}
                                        onClick={() => setShowAdvanced((value) => !value)}
                                        className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold text-white/85 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/60"
                                    >
                                        <span className="flex items-center gap-2">
                                            {t("Advanced rules")}
                                            {locked && <PlanLock plan="PRO" />}
                                        </span>
                                        <FontAwesomeIcon icon={faChevronDown} className={`text-xs text-white/40 transition-transform duration-200 motion-reduce:transition-none ${showAdvanced ? "rotate-180" : ""}`} aria-hidden="true" />
                                    </button>
                                    {showAdvanced && (
                                        <div id={`${formId}-advanced`} className="grid gap-4 border-t border-white/[0.06] px-4 pb-4 pt-4">
                                            {locked && (
                                                <p className="text-xs text-white/45">
                                                    {editing && advancedRulesUsed(editing.rules)
                                                        ? t("Rules you already set keep working. You can remove them; adding or changing rules comes with Pro.")
                                                        : t("Start dates, minimum cart, product limits, per-player limits and fixed amounts come with Pro.")}
                                                </p>
                                            )}
                                            <div className="grid gap-3 sm:grid-cols-3">
                                                <label>
                                                    <span className={fieldLabel}>{t("Starts")}</span>
                                                    <input type="datetime-local" value={form.startsAt} onChange={(e) => set("startsAt", e.target.value)} className={`mt-1.5 ${inputBase} py-2.5 [color-scheme:dark]`} />
                                                </label>
                                                <label>
                                                    <span className={fieldLabel}>{t("Minimum cart ({currency})", { currency: catalog.currency })}</span>
                                                    <input value={form.minCart} onChange={(e) => set("minCart", numeric(e.target.value, true))} placeholder={t("None")} inputMode="decimal" className={`mt-1.5 ${inputBase} py-2.5`} />
                                                </label>
                                                <label>
                                                    <span className={fieldLabel}>{t("Uses per player")}</span>
                                                    <input value={form.perBuyerLimit} onChange={(e) => set("perBuyerLimit", numeric(e.target.value).slice(0, 4))} placeholder={t("No limit")} inputMode="numeric" className={`mt-1.5 ${inputBase} py-2.5`} />
                                                </label>
                                            </div>

                                            {catalog.categories.length > 0 && (
                                                <fieldset>
                                                    <legend className={fieldLabel}>{t("Only for these categories")}</legend>
                                                    <div className="mt-1.5 flex flex-wrap gap-2">
                                                        {catalog.categories.map((category) => {
                                                            const active = form.categoryIds.includes(category.id);
                                                            return (
                                                                <button key={category.id} type="button" aria-pressed={active} onClick={() => toggleId("categoryIds", category.id)} className={chipClass(active)}>
                                                                    {category.name}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </fieldset>
                                            )}

                                            {catalog.products.length > 0 && (
                                                <fieldset>
                                                    <legend className={fieldLabel}>{t("Only for these products")}</legend>
                                                    {catalog.products.length > 8 && (
                                                        <input
                                                            type="search"
                                                            value={productQuery}
                                                            onChange={(e) => setProductQuery(e.target.value)}
                                                            placeholder={t("Search products")}
                                                            aria-label={t("Search products")}
                                                            className={`mt-1.5 ${inputBase}`}
                                                        />
                                                    )}
                                                    <ul className="mt-2 grid max-h-52 gap-1 overflow-y-auto rounded-lg border border-white/[0.06] p-1.5 sm:grid-cols-2">
                                                        {shownProducts.map((product) => (
                                                            <li key={product.id}>
                                                                <label className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm text-white/75 hover:bg-white/[0.04] hover:text-white">
                                                                    <input type="checkbox" checked={form.productIds.includes(product.id)} onChange={() => toggleId("productIds", product.id)} className="h-4 w-4 accent-purple-500" />
                                                                    <span className="truncate">{product.name}</span>
                                                                </label>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                    <p className="mt-1 text-[11px] text-white/35">{t("Pick nothing to discount every product.")}</p>
                                                </fieldset>
                                            )}

                                            <div className="flex items-center justify-between gap-4">
                                                <span>
                                                    <span className="block text-sm font-semibold text-white/85" id={`${formId}-stack`}>{t("Also discount items on sale")}</span>
                                                    <span className="block text-[11px] text-white/35">{t("When off, products with a running sale keep their sale price only.")}</span>
                                                </span>
                                                <Switch checked={form.stackWithSales} onChange={(value) => set("stackWithSales", value)} aria-labelledby={`${formId}-stack`} />
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="flex flex-wrap justify-end gap-2">
                                    {editingId && (
                                        <button type="button" onClick={resetForm} className={secondaryButton}>
                                            {t("Cancel editing")}
                                        </button>
                                    )}
                                    <button type="submit" disabled={busy} className={`${primaryButton} qs-press py-2.5`}>
                                        {busy ? <span className="loader-sm" aria-hidden="true" /> : <FontAwesomeIcon icon={editingId ? faPen : faPlus} className="text-xs" aria-hidden="true" />}
                                        {editingId ? t("Save changes") : t("Add code")}
                                    </button>
                                </div>
                            </form>
                            {error && (
                                <p key={attempt} role="alert" className="qs-error-in mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300">
                                    {t.api(error)}
                                </p>
                            )}
                            {denial && <UpgradePrompt denial={denial} onDismiss={() => setDenial(null)} className="mt-4" />}
                        </Panel>
                    </div>
                )}

                {loadState === "ready" && codes.length > 0 && (
                    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-white/40" aria-live="polite">
                        <span>{t.n(codes.length, "{count} code", "{count} codes")}</span>
                        {counts.active ? <span className="text-emerald-300/80">{t.n(counts.active, "{count} active", "{count} active")}</span> : null}
                        {counts.scheduled ? <span>{t.n(counts.scheduled, "{count} scheduled", "{count} scheduled")}</span> : null}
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
                            const amount = item.rules?.amountOff != null;
                            return (
                                <li
                                    key={item.id}
                                    style={{ "--i": Math.min(index, 10) }}
                                    className={`${item.fresh ? "qs-pop border-purple-500/50" : "qs-rise border-white/[0.08]"} ${editingId === item.id ? "border-purple-500/50" : ""} rounded-xl border qs-surface p-4 transition-colors duration-200 hover:border-purple-500/40`}
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div className="min-w-0 flex-1">
                                            <p className="flex flex-wrap items-center gap-2">
                                                <span className={`truncate font-mono text-sm font-bold ${state === "active" ? "text-white" : "text-white/50"}`}>{item.value}</span>
                                                <Badge tone={STATUS[state].tone}>{t(STATUS[state].label)}</Badge>
                                            </p>
                                            <p className="mt-1 text-xs font-medium text-white/60">{describe(item, state)}</p>
                                            <p className="mt-1 text-xs font-medium text-white/35">
                                                {item.usage_limit
                                                    ? t.n(item.usage_limit, "{used} of {count} uses", "{used} of {count} uses", { used: item.used_count })
                                                    : t.n(item.used_count, "{count} use, no limit", "{count} uses, no limit")}
                                                {item.orders > 0
                                                    ? ` · ${t("{revenue} in sales, {discount} given", { revenue: money(item.revenue), discount: money(item.discounted) })}`
                                                    : ""}
                                            </p>
                                        </div>

                                        <div className="flex shrink-0 items-center gap-2">
                                            <span className="rounded-full border border-purple-500/40 px-3 py-1 text-sm font-bold tabular-nums text-purple-300">
                                                -{amount ? money(item.rules.amountOff) : `${item.discount}%`}
                                            </span>
                                            <button type="button" onClick={() => copyCode(item.value)} aria-label={t("Copy {code}", { code: item.value })} title={t("Copy")} className={iconButton}>
                                                <FontAwesomeIcon icon={faCopy} />
                                            </button>
                                            {catalog.canEdit && (
                                                <>
                                                    <button type="button" onClick={() => startEdit(item)} aria-label={t("Edit {code}", { code: item.value })} title={t("Edit")} className={iconButton}>
                                                        <FontAwesomeIcon icon={faPen} />
                                                    </button>
                                                    <button type="button" onClick={() => setConfirm(item)} aria-label={t("Delete {code}", { code: item.value })} title={t("Delete")} className={iconDangerButton}>
                                                        <FontAwesomeIcon icon={faTrash} />
                                                    </button>
                                                </>
                                            )}
                                        </div>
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
