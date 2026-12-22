"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { useSession, signIn } from "next-auth/react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChartColumn, faCircleInfo, faDownload, faFileCsv, faFileCode, faLock } from "@fortawesome/free-solid-svg-icons";
import Link from "next/link";
import SalesChart from "@/components/charts/SalesChart";
import { Skeleton } from "@/components/Skeleton";
import { useToast } from "@/components/ToastContext";
import { useT } from "@/components/i18n/I18nProvider";
import { UpgradePrompt, isPlanDenial } from "@/components/dash/UpgradePrompt";
import { Badge, ErrorState, PageHeader, Panel, RedirectingNotice, StatCard, fieldLabel, inputBase, labelClass, pageClass, primaryButton, secondaryButton, segmentClass, segmentGroup } from "@/components/dash/ui";
import { ANALYTICS_RANGES } from "@/lib/config";
import { formatMoney } from "@/lib/currencies";
import { msg } from "@/lib/msg";
import { planCatalog } from "@/lib/plans";

const STATUS_OPTIONS = [
    { value: "all", label: msg("All orders") },
    { value: "delivered", label: msg("Delivered") },
    { value: "pending", label: msg("Waiting") },
    { value: "refunded", label: msg("Refunded") },
];

// What the advanced report adds, shown next to the upgrade prompt so a Free seller knows what they would get.
const ADVANCED_PREVIEW = [
    msg("Revenue by product, server mode and server"),
    msg("Refund and dispute rates"),
    msg("Discount codes: uses and money taken off"),
    msg("Returning buyers and orders per buyer"),
    msg("Best days and busiest weekdays"),
];

const percent = (value) => `${Math.round((Number(value) || 0) * 1000) / 10}%`;
const moneyLines = (list) => (Array.isArray(list) && list.length ? list.map((line) => formatMoney(line.amount, line.currency)).join(", ") : "-");
const todayKey = () => new Date().toISOString().slice(0, 10);

function filenameFrom(header, fallback) {
    const match = /filename="([^"]+)"/.exec(header ?? "");
    return match ? match[1] : fallback;
}

/** Rows with a bar for each, sized against the biggest row in the same currency. */
function BarTable({ title, rows, more, label, empty }) {
    const t = useT();
    const max = useMemo(() => {
        const out = new Map();
        for (const row of rows) out.set(row.currency, Math.max(out.get(row.currency) ?? 0, row.revenue));
        return out;
    }, [rows]);
    return (
        <Panel label={title}>
            {rows.length === 0 ? (
                <p className="mt-4 text-sm font-medium text-white/40">{empty}</p>
            ) : (
                <ul className="mt-4 grid gap-3">
                    {rows.map((row, index) => {
                        const width = max.get(row.currency) ? Math.max(2, (row.revenue / max.get(row.currency)) * 100) : 0;
                        return (
                            <li key={`${row.currency}-${index}`}>
                                <div className="flex items-baseline justify-between gap-3 text-sm">
                                    <span className="min-w-0 truncate font-semibold text-white">{label(row)}</span>
                                    <span className="shrink-0 font-semibold tabular-nums text-white">{formatMoney(row.revenue, row.currency)}</span>
                                </div>
                                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.05]" aria-hidden="true">
                                    <div className="h-full rounded-full bg-purple-500/70 transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${width}%` }} />
                                </div>
                                <p className="mt-1 text-xs font-medium text-white/35">
                                    {row.units != null ? `${t.n(row.units, "{count} unit", "{count} units")} · ` : ""}
                                    {t.n(row.orders, "{count} order", "{count} orders")}
                                </p>
                            </li>
                        );
                    })}
                </ul>
            )}
            {more > 0 && <p className="mt-4 text-xs font-medium text-white/35">{t.n(more, "{count} more row left out", "{count} more rows left out")}</p>}
        </Panel>
    );
}

function Fact({ label, value, hint }) {
    return (
        <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
            <p className={labelClass}>{label}</p>
            <p className="mt-2 text-xl font-semibold tabular-nums tracking-[-0.02em] text-white">{value}</p>
            {hint && <p className="mt-1 text-xs font-medium text-white/40">{hint}</p>}
        </div>
    );
}

export default function ReportsPage() {
    const t = useT();
    const { toast } = useToast();
    const { data: session, status } = useSession();
    const { id } = useParams();

    const [query, setQuery] = useState({ days: 30 });
    const [custom, setCustom] = useState({ from: "", to: "" });
    const [report, setReport] = useState(null);
    const [state, setState] = useState("loading");
    const [attempt, setAttempt] = useState(0);
    const [exportStatus, setExportStatus] = useState("all");
    const [exportProduct, setExportProduct] = useState("");
    const [exportMode, setExportMode] = useState("");
    const [busy, setBusy] = useState("");
    const [denial, setDenial] = useState(null);
    const [loadMessage, setLoadMessage] = useState("");

    useEffect(() => {
        if (status === "unauthenticated") signIn("discord", { callbackUrl: window.location.href });
    }, [status]);

    useEffect(() => {
        if (!id || status !== "authenticated" || !session?.user?.email) return;
        const controller = new AbortController();
        const params = new URLSearchParams(query.from ? { from: query.from, to: query.to } : { days: String(query.days) });
        fetch(`/api/shops/${id}/reports?${params}`, { signal: controller.signal, cache: "no-store" })
            .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
            .then(({ ok, data }) => {
                if (controller.signal.aborted) return;
                if (!ok || data.error || !data.summary) {
                    // A role without reports, or a store that is gone, is not worth retrying: say why instead.
                    setReport(null);
                    setLoadMessage(!ok && data?.message ? data.message : "");
                    setState(!ok && data?.message ? "denied" : "error");
                    return;
                }
                setReport(data);
                setCustom({ from: data.window.from, to: data.window.to });
                setState("ready");
            })
            .catch(() => {
                if (!controller.signal.aborted) setState("error");
            });
        return () => controller.abort();
    }, [id, query, attempt, status, session?.user?.email]);

    const pickDays = (days) => {
        setState("loading");
        setQuery({ days });
    };

    const applyCustom = (event) => {
        event.preventDefault();
        if (!custom.from || !custom.to) return;
        setState("loading");
        setQuery({ from: custom.from <= custom.to ? custom.from : custom.to, to: custom.from <= custom.to ? custom.to : custom.from });
    };

    const retry = useCallback(() => {
        setState("loading");
        setAttempt((value) => value + 1);
    }, []);

    const download = async (kind) => {
        if (busy || !report) return;
        // The server refuses it too; this only spares a request when the plan is known not to include exports.
        if (report.exportsLocked) {
            setDenial(report.exportsLocked);
            return;
        }
        setBusy(kind);
        setDenial(null);
        let url = `/api/shops/${id}/backup`;
        if (kind === "orders") {
            const params = new URLSearchParams({ from: report.window.from, to: report.window.to, status: exportStatus });
            if (exportProduct) params.set("product", exportProduct);
            if (exportMode) params.set("mode", exportMode);
            url = `/api/shops/${id}/orders/export?${params}`;
        } else if (kind === "products") {
            url = `/api/shops/${id}/products/export`;
        }
        try {
            const res = await fetch(url, { cache: "no-store" });
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                if (isPlanDenial(data)) setDenial(data);
                else toast(t("Export failed"), t.api(data.message, "Please try again."), { type: "error" });
                return;
            }
            const blob = await res.blob();
            const link = document.createElement("a");
            link.href = URL.createObjectURL(blob);
            link.download = filenameFrom(res.headers.get("content-disposition"), kind === "backup" ? "backup.json" : `${kind}.csv`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(link.href), 10000);
            if (res.headers.get("x-export-truncated") === "1") {
                toast(t("Export cut short"), t("Only the newest {count} orders fit in one file. Pick a shorter date range for the rest.", { count: res.headers.get("x-export-rows") }), { type: "error" });
            } else {
                toast(t("Export ready"), t("Your file is downloading."), { type: "success" });
            }
        } catch {
            toast(t("Export failed"), t("Check your connection and try again."), { type: "error" });
        } finally {
            setBusy("");
        }
    };

    if (status === "unauthenticated") return <RedirectingNotice status={status} />;

    const advanced = report?.advanced;
    const maxDays = report?.window?.maxDays ?? 30;
    const weekdayName = (weekday) => new Intl.DateTimeFormat(t.lang === "pl" ? "pl-PL" : "en-US", { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 7 + weekday)));
    // A plain badge, not the PlanLock link: a link cannot sit inside a button. The button itself shows the prompt.
    const lockBadge = report?.exportsLocked ? (
        <Badge tone="locked">
            <FontAwesomeIcon icon={faLock} className="h-2.5 w-2.5" aria-hidden="true" />
            {planCatalog()[report.exportsLocked.upgrade ?? "PRO"]?.name ?? "Pro"}
        </Badge>
    ) : null;
    const busiest = advanced ? Math.max(1, ...advanced.weekdays.map((day) => day.orders)) : 1;

    return (
        <main className={pageClass}>
            <div className="mx-auto w-full max-w-5xl">
                <PageHeader
                    back={{ href: `/app/shop/${id}`, label: t("Shop") }}
                    eyebrow={t("REPORTS")}
                    title={report?.name || t("Reports")}
                    description={t("Sales, buyers and exports for the dates you pick. Refunded orders are left out of revenue. Days are counted in UTC.")}
                />

                <div className="qs-rise mt-8 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between" style={{ "--i": 1 }}>
                    <div role="group" aria-label={t("Report range")} className={segmentGroup}>
                        {ANALYTICS_RANGES.map((days) =>
                            days > maxDays ? (
                                <Link key={days} href="/app/account/change-plan" title={t("Your plan keeps {days} days of reports", { days: maxDays })} className={segmentClass(false)}>
                                    <FontAwesomeIcon icon={faLock} className="text-[9px]" aria-hidden="true" />
                                    {t("{days}d", { days })}
                                </Link>
                            ) : (
                                <button key={days} type="button" onClick={() => pickDays(days)} aria-pressed={!query.from && query.days === days} className={segmentClass(!query.from && query.days === days)}>
                                    {t("{days}d", { days })}
                                </button>
                            )
                        )}
                    </div>
                    <form onSubmit={applyCustom} className="flex flex-wrap items-end gap-2">
                        <label className="grid gap-1">
                            <span className={fieldLabel}>{t("From")}</span>
                            <input type="date" value={custom.from} min={report?.window?.earliest} max={todayKey()} onChange={(event) => setCustom((value) => ({ ...value, from: event.target.value }))} className={`${inputBase} w-40`} />
                        </label>
                        <label className="grid gap-1">
                            <span className={fieldLabel}>{t("To")}</span>
                            <input type="date" value={custom.to} min={report?.window?.earliest} max={todayKey()} onChange={(event) => setCustom((value) => ({ ...value, to: event.target.value }))} className={`${inputBase} w-40`} />
                        </label>
                        <button type="submit" className={secondaryButton} disabled={!custom.from || !custom.to}>
                            {t("Show")}
                        </button>
                    </form>
                </div>

                {report?.window?.clamped && (
                    <p className="mt-3 flex items-center gap-2 text-xs font-medium text-amber-300/80">
                        <FontAwesomeIcon icon={faCircleInfo} aria-hidden="true" />
                        {t("Your plan keeps {days} days of reports, so the range starts on {date}.", { days: maxDays, date: report.window.from })}
                    </p>
                )}
                {report?.truncated && (
                    <p className="mt-3 flex items-center gap-2 text-xs font-medium text-amber-300/80">
                        <FontAwesomeIcon icon={faCircleInfo} aria-hidden="true" />
                        {t("This range has more than {count} orders, so the oldest are left out. Pick a shorter range.", { count: report.cap })}
                    </p>
                )}

                {state === "error" || state === "denied" ? (
                    <div className="mt-8">
                        <ErrorState title={t("Reports could not be loaded")} text={state === "denied" ? t.api(loadMessage) : t("Your orders are safe. Check your connection and try again.")} onRetry={state === "denied" ? null : retry} />
                    </div>
                ) : !report ? (
                    <div className="mt-8 grid gap-4" aria-busy="true">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            {[0, 1, 2].map((index) => (
                                <Skeleton key={index} className="h-28 w-full rounded-2xl" />
                            ))}
                        </div>
                        <Skeleton className="h-72 w-full rounded-2xl" />
                    </div>
                ) : (
                    <div className={`mt-8 grid gap-6 transition-opacity duration-200 motion-reduce:transition-none ${state === "loading" ? "opacity-50" : "opacity-100"}`} aria-busy={state === "loading"}>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <StatCard index={2} label={t("REVENUE")} value={report.summary.revenue.length ? report.summary.revenue.map((row) => formatMoney(row.revenue, row.currency)).join(", ") : formatMoney(0, report.currency)} hint={t("{from} to {to}", { from: report.window.from, to: report.window.to })} />
                            <StatCard index={3} label={t("PAID ORDERS")} value={report.summary.orders} hint={report.summary.refunded ? t.n(report.summary.refunded, "{count} refunded order not counted", "{count} refunded orders not counted") : null} />
                            <StatCard index={4} label={t("AVERAGE ORDER")} value={report.summary.revenue.length ? report.summary.revenue.map((row) => formatMoney(row.average, row.currency)).join(", ") : "-"} />
                        </div>

                        <Panel label={t("SALES BY DAY")} description={report.summary.revenue.length > 1 ? t("The chart shows {currency} orders only. Totals above keep each currency apart.", { currency: report.seriesCurrency }) : null}>
                            <div className="mt-6">
                                <SalesChart series={report.series} currency={report.seriesCurrency} />
                            </div>
                        </Panel>

                        {report.advancedLocked ? (
                            <Panel label={t("ADVANCED REPORTS")} title={t("See what sells, who comes back and what refunds cost")}>
                                <ul className="mt-4 grid gap-2 text-sm font-medium text-white/60 sm:grid-cols-2">
                                    {ADVANCED_PREVIEW.map((line) => (
                                        <li key={line} className="flex items-start gap-2">
                                            <FontAwesomeIcon icon={faChartColumn} className="mt-1 text-[11px] text-purple-400" aria-hidden="true" />
                                            {t(line)}
                                        </li>
                                    ))}
                                </ul>
                                <UpgradePrompt denial={report.advancedLocked} className="mt-5" />
                            </Panel>
                        ) : advanced ? (
                            <>
                                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                                    <Fact label={t("REFUNDS")} value={advanced.refunds.count} hint={t("{rate} of orders, {amount}", { rate: percent(advanced.refunds.rate), amount: moneyLines(advanced.refunds.amounts) })} />
                                    <Fact label={t("DISPUTES")} value={advanced.disputes.count} hint={t("{open} open, {won} won, {lost} lost", { open: advanced.disputes.open, won: advanced.disputes.won, lost: advanced.disputes.lost })} />
                                    <Fact label={t("BUYERS")} value={advanced.buyers.unique} hint={t("{share} came back for another order", { share: percent(advanced.buyers.repeatShare) })} />
                                    <Fact label={t("ORDERS PER BUYER")} value={(Math.round(advanced.buyers.ordersPerBuyer * 100) / 100).toString()} hint={t.n(advanced.buyers.repeat, "{count} returning buyer", "{count} returning buyers")} />
                                </div>

                                <BarTable
                                    title={t("REVENUE BY PRODUCT")}
                                    rows={advanced.products.rows}
                                    more={advanced.products.more}
                                    empty={t("No sales in this range.")}
                                    label={(row) => (row.variant ? `${row.name} (${row.variant})` : row.name || t("Unnamed product"))}
                                />
                                <div className="grid gap-6 lg:grid-cols-2">
                                    <BarTable
                                        title={t("REVENUE BY SERVER MODE")}
                                        rows={advanced.categories.rows}
                                        more={advanced.categories.more}
                                        empty={t("No sales in this range.")}
                                        label={(row) => row.name ?? t("No server mode")}
                                    />
                                    <BarTable
                                        title={t("REVENUE BY SERVER")}
                                        rows={advanced.servers.rows.map((row) => ({ ...row, units: null }))}
                                        more={advanced.servers.more}
                                        empty={t("No sales in this range.")}
                                        label={(row) => (row.unset ? t("Default server") : row.modes.length ? row.modes.join(", ") : t("Removed server mode"))}
                                    />
                                </div>

                                <Panel label={t("DISCOUNT CODES")}>
                                    {advanced.codes.rows.length === 0 ? (
                                        <p className="mt-4 text-sm font-medium text-white/40">{t("No discount codes were used in this range.")}</p>
                                    ) : (
                                        <div className="mt-4 overflow-x-auto">
                                            <table className="w-full min-w-[480px] text-left text-sm">
                                                <thead>
                                                    <tr className={labelClass}>
                                                        <th scope="col" className="pb-2 font-normal">{t("Code")}</th>
                                                        <th scope="col" className="pb-2 font-normal">{t("Orders")}</th>
                                                        <th scope="col" className="pb-2 font-normal">{t("Taken off")}</th>
                                                        <th scope="col" className="pb-2 font-normal">{t("Revenue")}</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {advanced.codes.rows.map((row) => (
                                                        <tr key={row.codeId} className="border-t border-white/[0.06]">
                                                            <td className="py-2 font-mono font-semibold text-white">{row.code ?? t("Deleted code")}</td>
                                                            <td className="py-2 tabular-nums text-white/70">{row.orders}</td>
                                                            <td className="py-2 tabular-nums text-white/70">{moneyLines(row.discount)}</td>
                                                            <td className="py-2 tabular-nums text-white/70">{moneyLines(row.revenue)}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </Panel>

                                <div className="grid gap-6 lg:grid-cols-2">
                                    <Panel label={t("BEST DAYS")}>
                                        {advanced.bestDays.length === 0 ? (
                                            <p className="mt-4 text-sm font-medium text-white/40">{t("No sales in this range.")}</p>
                                        ) : (
                                            <ol className="mt-4 grid gap-2">
                                                {advanced.bestDays.map((day) => (
                                                    <li key={`${day.currency}-${day.day}`} className="flex items-baseline justify-between gap-3 text-sm">
                                                        <span className="font-mono text-white/70">{day.day}</span>
                                                        <span className="text-xs text-white/35">{t.n(day.orders, "{count} order", "{count} orders")}</span>
                                                        <span className="font-semibold tabular-nums text-white">{formatMoney(day.revenue, day.currency)}</span>
                                                    </li>
                                                ))}
                                            </ol>
                                        )}
                                    </Panel>
                                    <Panel label={t("ORDERS BY WEEKDAY")}>
                                        <ul className="mt-4 grid gap-2">
                                            {[1, 2, 3, 4, 5, 6, 0].map((weekday) => {
                                                const count = advanced.weekdays[weekday].orders;
                                                return (
                                                    <li key={weekday} className="grid grid-cols-[7rem_1fr_3rem] items-center gap-3 text-sm">
                                                        <span className="truncate text-white/60">{weekdayName(weekday)}</span>
                                                        <span className="h-1.5 overflow-hidden rounded-full bg-white/[0.05]" aria-hidden="true">
                                                            <span className="block h-full rounded-full bg-purple-500/70" style={{ width: `${(count / busiest) * 100}%` }} />
                                                        </span>
                                                        <span className="text-right tabular-nums text-white">{count}</span>
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    </Panel>
                                </div>
                            </>
                        ) : null}

                        <Panel
                            label={t("EXPORTS")}
                            title={t("Download your data")}
                            description={
                                report.owner
                                    ? t("The orders file has buyer emails. They are personal data: keep the file safe and delete it when you are done.")
                                    : t("Buyer emails are personal data, so only the store owner's orders file has them. Yours lists nicknames.")
                            }
                        >
                            <>
                                {!report.exportsLocked && (
                                    <div className="mt-5 grid gap-3 sm:grid-cols-3">
                                        <label className="grid gap-1.5">
                                            <span className={fieldLabel}>{t("Status")}</span>
                                            <select value={exportStatus} onChange={(event) => setExportStatus(event.target.value)} className={`${inputBase} py-2.5`}>
                                                {STATUS_OPTIONS.map((option) => (
                                                    <option key={option.value} value={option.value}>
                                                        {t(option.label)}
                                                    </option>
                                                ))}
                                            </select>
                                        </label>
                                        <label className="grid gap-1.5">
                                            <span className={fieldLabel}>{t("Product")}</span>
                                            <select value={exportProduct} onChange={(event) => setExportProduct(event.target.value)} className={`${inputBase} py-2.5`}>
                                                <option value="">{t("All products")}</option>
                                                {(report.filters?.products ?? []).map((product) => (
                                                    <option key={product.id} value={product.id}>
                                                        {product.name}
                                                    </option>
                                                ))}
                                            </select>
                                        </label>
                                        <label className="grid gap-1.5">
                                            <span className={fieldLabel}>{t("Server mode")}</span>
                                            <select value={exportMode} onChange={(event) => setExportMode(event.target.value)} className={`${inputBase} py-2.5`}>
                                                <option value="">{t("All server modes")}</option>
                                                {(report.filters?.modes ?? []).map((mode) => (
                                                    <option key={mode.id} value={mode.id}>
                                                        {mode.name}
                                                    </option>
                                                ))}
                                            </select>
                                        </label>
                                    </div>
                                )}
                                    <p className="mt-3 text-xs font-medium text-white/35">{t("The orders file covers {from} to {to}, the range shown above.", { from: report.window.from, to: report.window.to })}</p>
                                    <div className="mt-5 flex flex-wrap gap-2">
                                        <button type="button" onClick={() => download("orders")} disabled={Boolean(busy)} className={primaryButton}>
                                            <FontAwesomeIcon icon={busy === "orders" ? faDownload : faFileCsv} className={busy === "orders" ? "animate-pulse motion-reduce:animate-none" : ""} aria-hidden="true" />
                                            {t("Export orders")}
                                            {lockBadge}
                                        </button>
                                        <button type="button" onClick={() => download("products")} disabled={Boolean(busy)} className={secondaryButton}>
                                            <FontAwesomeIcon icon={faFileCsv} aria-hidden="true" />
                                            {t("Export products")}
                                            {lockBadge}
                                        </button>
                                        {report.owner && (
                                            <button type="button" onClick={() => download("backup")} disabled={Boolean(busy)} className={secondaryButton}>
                                                <FontAwesomeIcon icon={faFileCode} aria-hidden="true" />
                                                {t("Download store backup")}
                                                {lockBadge}
                                            </button>
                                        )}
                                    </div>
                                    {report.owner && <p className="mt-3 text-xs font-medium text-white/35">{t("The backup is a JSON file with your settings, look, server modes, products with their commands, and discount codes. It has no orders or buyer data.")}</p>}
                            </>
                            {isPlanDenial(denial) && <UpgradePrompt denial={denial} onDismiss={() => setDenial(null)} className="mt-5" />}
                        </Panel>
                    </div>
                )}
            </div>
        </main>
    );
}
