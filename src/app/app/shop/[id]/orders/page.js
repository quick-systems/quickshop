"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useSession, signIn } from "next-auth/react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faBagShopping, faChevronRight, faClock, faMagnifyingGlass } from "@fortawesome/free-solid-svg-icons";
import { RowSkeleton } from "@/components/Skeleton";
import { EmptyState, ErrorState, focusRing, secondaryButton } from "@/components/dash/ui";
import { formatMoney } from "@/lib/currencies";
import { ORDER_STATES, filterOrders, orderState, summariseOrders } from "@/lib/order-view";

const PAGE = 25;

const DOT = {
    delivered: "bg-emerald-400",
    pending: "bg-amber-400",
    held: "bg-red-400",
    refunded: "bg-white/30",
};

const PILL = {
    delivered: "border-emerald-500/25 text-emerald-300",
    pending: "border-amber-500/25 text-amber-300",
    held: "border-red-500/30 text-red-300",
    refunded: "border-white/15 text-white/40",
};

function formatUnixTimestamp(timestamp) {
    const date = new Date(Number(timestamp) * 1000);
    const pad = (n) => n.toString().padStart(2, "0");
    return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} at ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function OrdersPage() {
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

    // Older orders come a page at a time, so a busy shop never loads its whole history at once.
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
        { key: "all", label: "ORDERS", value: summary.counts.all },
        { key: "delivered", label: "DELIVERED", value: summary.counts.delivered },
        { key: "pending", label: "WAITING", value: summary.counts.pending },
        { key: "refunded", label: "REFUNDED", value: summary.counts.refunded },
    ];

    return (
        <div className="min-h-screen px-4 pb-16 pt-20 sm:px-6 md:pl-72 md:pt-10">
            <div className="mx-auto w-full max-w-4xl">
                <div className="qs-rise flex flex-wrap items-end justify-between gap-4">
                    <div className="min-w-0">
                        <p className="font-mono text-xs tracking-[0.3em] text-purple-500">ORDERS</p>
                        <h1 className="mt-3 break-words text-2xl font-black text-white sm:text-3xl">{shopName || "Shop orders"}</h1>
                        {!loading && !error && orders.length > 0 && (
                            <p className="mt-2 text-sm font-medium text-white/45">
                                Kept revenue in this list:{" "}
                                <span className="font-bold text-white">
                                    {summary.revenue.length ? summary.revenue.map((line) => formatMoney(line.amount, line.currency)).join(", ") : formatMoney(0, "PLN")}
                                </span>
                            </p>
                        )}
                    </div>
                    <Link href={`/app/shop/${id}`} className={secondaryButton}>
                        <FontAwesomeIcon icon={faArrowLeft} className="text-xs" /> Back
                    </Link>
                </div>

                {loading ? (
                    <div className="mt-8 grid gap-2" aria-busy="true">
                        <div className="skeleton mb-4 h-20 w-full rounded-2xl" />
                        <RowSkeleton />
                        <RowSkeleton />
                        <RowSkeleton />
                    </div>
                ) : error ? (
                    <div className="mt-8">
                        <ErrorState title="Orders could not be loaded" text="Check your connection and try again." onRetry={retry} />
                    </div>
                ) : orders.length === 0 ? (
                    <div className="mt-8">
                        <EmptyState
                            icon={faBagShopping}
                            title="No orders yet"
                            text="Orders show up here as soon as a player buys something in your store."
                            action={
                                <Link href={`/shop/${id}`} target="_blank" className={secondaryButton}>
                                    Open your store
                                </Link>
                            }
                        />
                    </div>
                ) : (
                    <>
                        <div className="qs-rise mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 sm:grid-cols-4" style={{ "--i": 1 }}>
                            {tiles.map((tile) => (
                                <button
                                    key={tile.key}
                                    type="button"
                                    onClick={() => choose(tile.key)}
                                    aria-pressed={state === tile.key}
                                    className={`cursor-pointer bg-[#0d0d0f] px-5 py-4 text-left transition-colors duration-200 hover:bg-white/[0.04] ${focusRing} ${
                                        state === tile.key ? "bg-purple-500/[0.08]" : ""
                                    }`}
                                >
                                    <span className="block font-mono text-[10px] tracking-[0.25em] text-white/40">{tile.label}</span>
                                    <span className="mt-1 block text-2xl font-black tabular-nums text-white">{tile.value}</span>
                                </button>
                            ))}
                        </div>

                        <div className="qs-rise mt-4 flex flex-col gap-3 sm:flex-row sm:items-center" style={{ "--i": 2 }}>
                            <label className="relative flex-1">
                                <span className="sr-only">Search orders</span>
                                <FontAwesomeIcon icon={faMagnifyingGlass} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-white/30" />
                                <input
                                    type="search"
                                    value={query}
                                    maxLength={80}
                                    onChange={(event) => {
                                        setQuery(event.target.value);
                                        setShown(PAGE);
                                    }}
                                    placeholder="Search by product, player or order id"
                                    className="w-full rounded-xl border border-white/10 bg-white/5 py-2.5 pl-10 pr-3 text-sm font-medium text-white outline-none transition-colors duration-200 placeholder:text-white/25 focus:border-purple-500/60"
                                />
                            </label>
                            <div role="group" aria-label="Order status" className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] sm:pb-0">
                                {["all", "delivered", "pending", "held", "refunded"].map((key) => (
                                    <button
                                        key={key}
                                        type="button"
                                        aria-pressed={state === key}
                                        onClick={() => choose(key)}
                                        className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors duration-200 ${focusRing} ${
                                            state === key ? "border-purple-500/60 bg-purple-500/15 text-white" : "border-white/10 text-white/50 hover:text-white"
                                        }`}
                                    >
                                        {key !== "all" && <span className={`h-1.5 w-1.5 rounded-full ${DOT[key]}`} aria-hidden="true" />}
                                        {key === "all" ? "All" : ORDER_STATES[key].label}
                                        <span className="text-white/35">{summary.counts[key]}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <p className="mt-4 text-xs font-medium text-white/35" aria-live="polite">
                            {filtered ? `${visible.length} of ${orders.length} loaded orders match` : `Newest first, ${orders.length} orders${nextCursor ? " loaded" : ""}`}
                            {state !== "all" && ORDER_STATES[state] ? `. ${ORDER_STATES[state].hint}` : ""}
                        </p>

                        <ul className="mt-3 grid gap-2">
                            {visible.length === 0 && (
                                <li className="rounded-xl border border-dashed border-white/10 px-4 py-10 text-center">
                                    <p className="text-sm font-medium text-white/40">No orders match.</p>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setQuery("");
                                            choose("all");
                                        }}
                                        className={`${secondaryButton} mt-4`}
                                    >
                                        Show all orders
                                    </button>
                                </li>
                            )}
                            {visible.slice(0, shown).map((order) => {
                                const current = orderState(order);
                                return (
                                    <li key={order.id}>
                                        <Link
                                            href={`/app/shop/${id}/orders/${order.id}`}
                                            className={`group flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#0d0d0f] p-4 transition-colors duration-200 hover:border-purple-500/40 ${focusRing} ${
                                                current === "refunded" ? "opacity-60" : ""
                                            }`}
                                        >
                                            <span className="flex min-w-0 items-center gap-3">
                                                <span title={ORDER_STATES[current].hint} className={`h-2 w-2 shrink-0 rounded-full ${DOT[current]}`} aria-hidden="true" />
                                                <span className="min-w-0">
                                                    <span className="flex flex-wrap items-center gap-2 font-bold text-white">
                                                        <span className="truncate">{order.product}</span>
                                                        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${PILL[current]}`}>
                                                            {ORDER_STATES[current].label}
                                                        </span>
                                                        {order.dispute === "open" && current !== "held" && (
                                                            <span className="shrink-0 rounded-full border border-amber-400/30 px-2 py-0.5 text-[10px] font-bold text-amber-300">DISPUTED</span>
                                                        )}
                                                    </span>
                                                    <span className="mt-0.5 flex items-center gap-2 font-mono text-xs text-white/40">
                                                        {order.nickname && <span className="truncate text-white/60">{order.nickname}</span>}
                                                        <FontAwesomeIcon icon={faClock} className="text-[10px]" />
                                                        <span className="truncate">{formatUnixTimestamp(order.date)}</span>
                                                    </span>
                                                </span>
                                            </span>
                                            <span className="flex shrink-0 items-center gap-3">
                                                <span className={`font-bold tabular-nums ${current === "refunded" ? "text-white/40 line-through" : "text-white"}`}>
                                                    {formatMoney(order.price, order.currency)}
                                                </span>
                                                <FontAwesomeIcon icon={faChevronRight} className="text-[10px] text-white/25 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-white/60 motion-reduce:transition-none" />
                                            </span>
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                        {visible.length > shown && (
                            <div className="mt-4 flex flex-col items-center gap-2">
                                <button type="button" onClick={() => setShown((value) => value + PAGE)} className={secondaryButton}>
                                    Show {Math.min(PAGE, visible.length - shown)} more
                                </button>
                                <p className="text-[11px] font-medium text-white/30">
                                    Showing {shown} of {visible.length}
                                </p>
                            </div>
                        )}
                        {visible.length <= shown && nextCursor && (
                            <div className="mt-4 flex flex-col items-center gap-2">
                                <button type="button" onClick={loadOlder} disabled={loadingOlder} className={secondaryButton}>
                                    {loadingOlder && <span className="loader-sm" aria-hidden="true" />}
                                    {loadingOlder ? "Loading" : "Load older orders"}
                                </button>
                                {olderError && <p role="alert" className="text-[11px] font-medium text-red-300">Older orders could not be loaded. Try again.</p>}
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
