"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useSession, signIn } from "next-auth/react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBagShopping, faChevronRight } from "@fortawesome/free-solid-svg-icons";
import { RowSkeleton } from "@/components/Skeleton";
import { useT } from "@/components/i18n/I18nProvider";
import { Badge, EmptyState, ErrorState, ItemSlot, PageHeader, RedirectingNotice, SearchField, chipClass, labelClass, pageClass, secondaryButton } from "@/components/dash/ui";
import { formatMoney } from "@/lib/currencies";
import { ORDER_STATES, filterOrders, orderState, summariseOrders } from "@/lib/order-view";

const PAGE = 25;

const DOT = {
    delivered: "bg-emerald-400",
    pending: "bg-amber-400",
    failed: "bg-red-400",
    held: "bg-red-400",
    refunded: "bg-white/30",
};

const TONE = {
    delivered: "success",
    pending: "warning",
    failed: "danger",
    held: "danger",
    refunded: "muted",
};

function formatUnixTimestamp(timestamp, t) {
    const date = new Date(Number(timestamp) * 1000);
    const pad = (n) => n.toString().padStart(2, "0");
    return t("{date} at {time}", { date: `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`, time: `${pad(date.getHours())}:${pad(date.getMinutes())}` });
}

function formatShortTimestamp(timestamp) {
    const date = new Date(Number(timestamp) * 1000);
    const pad = (n) => n.toString().padStart(2, "0");
    return `${pad(date.getDate())}.${pad(date.getMonth() + 1)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function OrdersPage() {
    const t = useT();
    const { data: session, status } = useSession();
    const { id } = useParams();
    const [orders, setOrders] = useState([]);
    const [shopName, setShopName] = useState("");
    const [loadedId, setLoadedId] = useState(null);
    const [error, setError] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const [state, setState] = useState("all");
    const [query, setQuery] = useState("");
    const [shown, setShown] = useState(PAGE);
    const [nextCursor, setNextCursor] = useState(null);
    const [loadingOlder, setLoadingOlder] = useState(false);
    const [olderError, setOlderError] = useState(false);
    const loading = loadedId !== id;

    useEffect(() => {
        if (status === "unauthenticated") {
            signIn("discord", { callbackUrl: window.location.href });
            return;
        }

        if (status === "authenticated" && session?.user?.email && id) {
            let active = true;
            fetch(`/api/orders?shop_id=${encodeURIComponent(id)}`, { cache: "no-store" })
                .then(async (res) => {
                    const data = await res.json().catch(() => ({}));
                    if (!res.ok || data.error || !Array.isArray(data.orders)) throw new Error("orders");
                    return data;
                })
                .then((data) => {
                    if (!active) return;
                    setOrders(data.orders);
                    setNextCursor(typeof data.next_cursor === "string" ? data.next_cursor : null);
                    setShopName(data.shop_name || id);
                    setError(false);
                    setLoadedId(id);
                })
                .catch(() => {
                    if (!active) return;
                    setError(true);
                    setLoadedId(id);
                });
            return () => {
                active = false;
            };
        }
    }, [status, session?.user?.email, id, attempt]);

    const loadOlder = async () => {
        if (!nextCursor || loadingOlder) return;
        setLoadingOlder(true);
        setOlderError(false);
        try {
            const res = await fetch(`/api/orders?shop_id=${encodeURIComponent(id)}&cursor=${encodeURIComponent(nextCursor)}`, { cache: "no-store" });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || data.error || !Array.isArray(data.orders)) throw new Error("orders");
            setOrders((current) => {
                const known = new Set(current.map((order) => order.id));
                return [...current, ...data.orders.filter((order) => !known.has(order.id))];
            });
            setNextCursor(typeof data.next_cursor === "string" ? data.next_cursor : null);
        } catch {
            setOlderError(true);
        }
        setLoadingOlder(false);
    };

    const retry = useCallback(() => {
        setLoadedId(null);
        setAttempt((value) => value + 1);
    }, []);

    const summary = useMemo(() => summariseOrders(orders), [orders]);
    const visible = useMemo(() => filterOrders(orders, { state, query }), [orders, state, query]);
    const filtered = state !== "all" || query.trim();

    const choose = (next) => {
        setState(next);
        setShown(PAGE);
    };

    const tiles = [
        { key: "all", label: t("ORDERS"), value: summary.counts.all },
        { key: "delivered", label: t("DELIVERED"), value: summary.counts.delivered },
        { key: "pending", label: t("WAITING"), value: summary.counts.pending },
        { key: "refunded", label: t("REFUNDED"), value: summary.counts.refunded },
    ];

    if (status === "unauthenticated") return <RedirectingNotice status={status} />;

    return (
        <main className={pageClass}>
            <div className="mx-auto w-full max-w-5xl">
                <PageHeader
                    back={{ href: `/app/shop/${id}`, label: t("Shop") }}
                    eyebrow={t("ORDERS")}
                    title={shopName || t("Shop orders")}
                    description={
                        !loading && !error && orders.length > 0 ? (
                            t("Kept revenue in this list: {amount}", {
                                amount: (
                                    <span className="font-semibold text-white">
                                        {summary.revenue.length ? summary.revenue.map((line) => formatMoney(line.amount, line.currency)).join(", ") : formatMoney(0, "PLN")}
                                    </span>
                                ),
                            })
                        ) : null
                    }
                />

                {loading ? (
                    <div className="mt-8 grid gap-2" aria-busy="true">
                        <div className="skeleton mb-4 h-20 w-full rounded-2xl" />
                        <RowSkeleton />
                        <RowSkeleton />
                        <RowSkeleton />
                    </div>
                ) : error ? (
                    <div className="mt-8">
                        <ErrorState title={t("Orders could not be loaded")} text={t("Check your connection and try again.")} onRetry={retry} />
                    </div>
                ) : orders.length === 0 ? (
                    <div className="mt-8">
                        <EmptyState
                            icon={faBagShopping}
                            title={t("No orders yet")}
                            text={t("Orders show up here as soon as a player buys something in your store.")}
                            action={
                                <Link href={`/shop/${id}`} target="_blank" className={secondaryButton}>
                                    {t("Open your store")}
                                </Link>
                            }
                        />
                    </div>
                ) : (
                    <>
                        <div className="qs-rise mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.06] sm:grid-cols-4" style={{ "--i": 1 }}>
                            {tiles.map((tile) => (
                                <button
                                    key={tile.key}
                                    type="button"
                                    onClick={() => choose(tile.key)}
                                    aria-pressed={state === tile.key}
                                    className={`group relative cursor-pointer qs-surface px-4 py-4 text-left outline-none after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-purple-500 after:transition-opacity after:duration-200 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-purple-500/60 sm:px-5 ${
                                        state === tile.key ? "after:opacity-100" : "after:opacity-0"
                                    }`}
                                >
                                    <span className={`block ${labelClass} transition-colors duration-200 group-hover:text-white/60`}>{tile.label}</span>
                                    <span className="mt-1.5 block text-2xl font-semibold tracking-[-0.02em] tabular-nums text-white">{tile.value}</span>
                                </button>
                            ))}
                        </div>

                        <div className="qs-rise mt-4 flex flex-col gap-3 sm:flex-row sm:items-center" style={{ "--i": 2 }}>
                            <SearchField
                                label={t("Search orders")}
                                className="min-w-0 flex-1"
                                value={query}
                                onChange={(event) => {
                                    setQuery(event.target.value);
                                    setShown(PAGE);
                                }}
                                placeholder={t("Search by product, player or order id")}
                            />
                            <div role="group" aria-label={t("Order status")} className="-mx-1 flex gap-1.5 overflow-x-auto px-1 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
                                {["all", "pending", "failed", "delivered", "held", "refunded"].filter((key) => key !== "held" || summary.counts.held > 0 || state === "held").map((key) => (
                                    <button
                                        key={key}
                                        type="button"
                                        aria-pressed={state === key}
                                        onClick={() => choose(key)}
                                        className={chipClass(state === key)}
                                    >
                                        {key !== "all" && <span className={`h-1.5 w-1.5 rounded-full ${DOT[key]}`} aria-hidden="true" />}
                                        {key === "all" ? t("All") : t(ORDER_STATES[key].label)}
                                        <span className="text-white/35">{summary.counts[key]}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <p className="mt-4 text-xs font-medium text-white/35" aria-live="polite">
                            {filtered
                                ? t.n(orders.length, "{shown} of {count} loaded orders match", "{shown} of {count} loaded orders match", { shown: visible.length })
                                : nextCursor
                                ? t.n(orders.length, "Newest first, {count} orders loaded", "Newest first, {count} orders loaded")
                                : t.n(orders.length, "Newest first, {count} orders", "Newest first, {count} orders")}
                            {state !== "all" && ORDER_STATES[state] ? `. ${t(ORDER_STATES[state].hint)}` : ""}
                        </p>

                        <ul className="mt-3 divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.08] qs-surface">
                            {visible.length > 0 && (
                                <li aria-hidden="true" className="hidden items-center gap-4 bg-white/[0.015] px-5 py-2.5 sm:flex">
                                    <span className={`flex-1 ${labelClass}`}>{t("Order")}</span>
                                    <span className={`w-36 ${labelClass}`}>{t("Placed")}</span>
                                    <span className={`w-24 text-right ${labelClass}`}>{t("Amount")}</span>
                                    <span className="w-2.5" />
                                </li>
                            )}
                            {visible.length === 0 && (
                                <li className="px-4 py-10 text-center">
                                    <p className="text-sm font-medium text-white/40">{t("No orders match.")}</p>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setQuery("");
                                            choose("all");
                                        }}
                                        className={`${secondaryButton} mt-4`}
                                    >
                                        {t("Show all orders")}
                                    </button>
                                </li>
                            )}
                            {visible.slice(0, shown).map((order) => {
                                const current = orderState(order);
                                return (
                                    <li key={order.id} className="min-w-0">
                                        <Link
                                            href={`/app/shop/${id}/orders/${order.id}`}
                                            className={`qs-row group flex items-center justify-between gap-3 px-4 py-3 outline-none focus-visible:bg-white/[0.03] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-purple-500/60 sm:gap-4 sm:px-5 ${
                                                current === "refunded" ? "opacity-60" : ""
                                            }`}
                                        >
                                            <span className="flex min-w-0 flex-1 items-center gap-3">
                                                <span className="relative shrink-0">
                                                    <ItemSlot src={order.icon} icon={faBagShopping} size="sm" />
                                                    <span title={t(ORDER_STATES[current].hint)} className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-[#0c0c0e] ${DOT[current]}`} aria-hidden="true" />
                                                </span>
                                                <span className="min-w-0 flex-1">
                                                    <span className="flex min-w-0 flex-wrap items-center gap-2 text-sm font-semibold text-white">
                                                        <span className="min-w-0 max-w-full truncate">{order.product}</span>
                                                        <Badge tone={TONE[current]}>{t(ORDER_STATES[current].label)}</Badge>
                                                        {order.dispute === "open" && current !== "held" && <Badge tone="warning">{t("Disputed")}</Badge>}
                                                    </span>
                                                    <span className="mt-0.5 flex min-w-0 items-center gap-2 text-xs text-white/45">
                                                        {order.nickname && <span className="truncate font-mono text-white/60">{order.nickname}</span>}
                                                        <span className="shrink-0 font-mono sm:hidden">{formatShortTimestamp(order.date)}</span>
                                                    </span>
                                                    {current === "failed" && order.error && (
                                                        <span title={order.error} className="mt-0.5 block min-w-0 truncate font-mono text-xs text-red-300/80">{order.error}</span>
                                                    )}
                                                </span>
                                            </span>
                                            <span className="hidden w-36 shrink-0 truncate font-mono text-xs text-white/45 sm:block">{formatUnixTimestamp(order.date, t)}</span>
                                            <span className="flex shrink-0 items-center gap-3">
                                                <span className={`text-sm font-semibold tabular-nums sm:w-24 sm:text-right ${current === "refunded" ? "text-white/40 line-through" : "text-white"}`}>
                                                    {formatMoney(order.price, order.currency)}
                                                </span>
                                                <span className="hidden sm:inline" aria-hidden="true">
                                                    <FontAwesomeIcon icon={faChevronRight} className="text-[10px] text-white/25 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-white/60 motion-reduce:transition-none" />
                                                </span>
                                            </span>
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                        {visible.length > shown && (
                            <div className="mt-4 flex flex-col items-center gap-2">
                                <button type="button" onClick={() => setShown((value) => value + PAGE)} className={secondaryButton}>
                                    {t("Show {count} more", { count: Math.min(PAGE, visible.length - shown) })}
                                </button>
                                <p className="text-[11px] font-medium text-white/30">
                                    {t("Showing {shown} of {total}", { shown, total: visible.length })}
                                </p>
                            </div>
                        )}
                        {visible.length <= shown && nextCursor && (
                            <div className="mt-4 flex flex-col items-center gap-2">
                                <button type="button" onClick={loadOlder} disabled={loadingOlder} className={secondaryButton}>
                                    {loadingOlder && <span className="loader-sm" aria-hidden="true" />}
                                    {loadingOlder ? t("Loading") : t("Load older orders")}
                                </button>
                                {olderError && <p role="alert" className="text-[11px] font-medium text-red-300">{t("Older orders could not be loaded. Try again.")}</p>}
                            </div>
                        )}
                    </>
                )}
            </div>
        </main>
    );
}
