"use client";

import { signIn, useSession } from "next-auth/react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBagShopping, faChevronRight, faClock } from "@fortawesome/free-solid-svg-icons";
import { RowSkeleton } from "@/components/Skeleton";
import { formatMoney } from "@/lib/currencies";
import { ORDER_STATES, orderState } from "@/lib/order-view";
import { useToast } from "@/components/ToastContext";
import { useT } from "@/components/i18n/I18nProvider";
import { Badge, EmptyState, ErrorState, ItemSlot, PageHeader, RedirectingNotice, pageClass, secondaryButton } from "@/components/dash/ui";

const TONE = { delivered: "success", pending: "warning", held: "danger", refunded: "muted" };

export default function Transactions() {
    const t = useT();
    const { data: session, status } = useSession();
    const { toast } = useToast();
    const [orders, setOrders] = useState([]);
    const [loadingOrders, setLoadingOrders] = useState(true);
    const [failed, setFailed] = useState(false);
    const [nextCursor, setNextCursor] = useState(null);
    const [loadingOlder, setLoadingOlder] = useState(false);

    const load = useCallback(() => {
        setLoadingOrders(true);
        setFailed(false);
        return fetch("/api/orders", { cache: "no-store" })
            .then(res => res.json())
            .then(data => {
                if (data.error || !Array.isArray(data.orders)) throw new Error("orders");
                setOrders(data.orders);
                setNextCursor(typeof data.next_cursor === "string" ? data.next_cursor : null);
            })
            .catch(() => setFailed(true))
            .finally(() => setLoadingOrders(false));
    }, []);

    useEffect(() => {
        if (status === "unauthenticated") {
            signIn("discord", { callbackUrl: window.location.href });
            return;
        }
        if (status !== "authenticated" || !session?.user?.email) return;
        const timer = setTimeout(load, 0);
        return () => clearTimeout(timer);
    }, [status, session?.user?.email, load]);

    const loadOlder = async () => {
        if (!nextCursor || loadingOlder) return;
        setLoadingOlder(true);
        try {
            const res = await fetch(`/api/orders?cursor=${encodeURIComponent(nextCursor)}`, { cache: "no-store" });
            const data = await res.json().catch(() => ({}));
            if (res.ok && !data.error && Array.isArray(data.orders)) {
                setOrders((current) => {
                    const known = new Set(current.map((order) => order.id));
                    return [...current, ...data.orders.filter((order) => !known.has(order.id))];
                });
                setNextCursor(typeof data.next_cursor === "string" ? data.next_cursor : null);
            } else {
                toast(t("Could not load older orders"), t("Please try again."), { type: "error" });
            }
        } catch {
            toast(t("Could not load older orders"), t("Please try again."), { type: "error" });
        }
        setLoadingOlder(false);
    };

    function formatUnixTimestamp(timestamp) {
        const date = new Date(Number(timestamp) * 1000);
        const pad = (n) => n.toString().padStart(2, '0');
        return t("{date} at {time}", { date: `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`, time: `${pad(date.getHours())}:${pad(date.getMinutes())}` });
    }

    if (status !== "authenticated") return <RedirectingNotice status={status} />;

    return (
        <main className={pageClass}>
            <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
                <PageHeader back={{ href: "/app", label: t("Dashboard") }} eyebrow={t("ORDERS")} title={t("All orders")} description={t("Every order across the shops you own or help run, newest first.")} />

                <div className="mt-4 grid grid-cols-1 gap-2">
                    {loadingOrders && (<><RowSkeleton /><RowSkeleton /><RowSkeleton /></>)}
                    {!loadingOrders && failed && (
                        <ErrorState title={t("Orders could not be loaded")} text={t("Check your connection and try again.")} onRetry={load} />
                    )}
                    {!loadingOrders && !failed && orders.length === 0 && (
                        <EmptyState icon={faBagShopping} title={t("No orders yet")} text={t("Orders show up here as soon as a player buys something in one of your stores.")} />
                    )}
                    {!loadingOrders && !failed && orders.length > 0 && (
                    <div className="qs-rise divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.08] qs-surface">
                    {orders.map((order) => {
                        const current = orderState(order);
                        return (
                        <Link
                            key={order.id}
                            href={`/app/shop/${order.shop_id}/orders/${order.id}`}
                            className={`qs-row group flex items-center justify-between gap-3 px-4 py-3 outline-none focus-visible:bg-white/[0.03] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-purple-500/60 sm:gap-4 sm:px-5 ${current === "refunded" ? "opacity-60" : ""}`}
                        >
                            <ItemSlot src={order.icon} icon={faBagShopping} size="sm" />
                            <span className="min-w-0 flex-1">
                                <span className="flex min-w-0 flex-wrap items-center gap-2 text-sm font-semibold text-white">
                                    <span className="min-w-0 max-w-full truncate">{order.product || t("Order")}</span>
                                    <Badge tone={TONE[current]}>{t(ORDER_STATES[current].label)}</Badge>
                                </span>
                                <span className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-xs text-white/45">
                                    {order.shop && <span className="max-w-full truncate text-white/60">{order.shop}</span>}
                                    {order.nickname && <span className="max-w-full truncate">{order.nickname}</span>}
                                    <span className="flex shrink-0 items-center gap-2">
                                        <FontAwesomeIcon icon={faClock} className="text-[10px]" aria-hidden="true" />
                                        {formatUnixTimestamp(order.date)}
                                    </span>
                                </span>
                            </span>
                            <span className="flex shrink-0 items-center gap-3">
                                <span className={`text-sm font-semibold tabular-nums ${current === "refunded" ? "text-white/40 line-through" : "text-white"}`}>{formatMoney(order.price, order.currency)}</span>
                                <span className="hidden sm:inline" aria-hidden="true">
                                    <FontAwesomeIcon icon={faChevronRight} className="text-[10px] text-white/25 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-white/60 motion-reduce:transition-none" />
                                </span>
                            </span>
                        </Link>
                        );
                    })}
                    </div>
                    )}
                    {!loadingOrders && !failed && nextCursor && (
                        <button type="button" onClick={loadOlder} disabled={loadingOlder} className={`${secondaryButton} mt-2 justify-self-center`}>
                            {loadingOlder && <span className="loader-sm" aria-hidden="true" />}
                            {loadingOlder ? t("Loading") : t("Load older orders")}
                        </button>
                    )}
                </div>
            </div>
        </main>
    );
}
