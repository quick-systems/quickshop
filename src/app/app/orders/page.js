"use client";

import { signIn, useSession } from "next-auth/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBagShopping, faChevronRight, faClock } from "@fortawesome/free-solid-svg-icons";
import { RowSkeleton } from "@/components/Skeleton";
import { formatMoney } from "@/lib/currencies";
import { EmptyState, PageHeader, RedirectingNotice, focusRing, pageClass, secondaryButton } from "@/components/dash/ui";

export default function Transactions() {
    const { data: session, status } = useSession();
    const [orders, setOrders] = useState([]);
    const [loadingOrders, setLoadingOrders] = useState(true);
    const [nextCursor, setNextCursor] = useState(null);
    const [loadingOlder, setLoadingOlder] = useState(false);

    useEffect(() => {
        if (status === "unauthenticated") {
            signIn("discord", { callbackUrl: window.location.href });
            return;
        }
        if (status !== "authenticated" || !session?.user?.email) return;

        fetch("/api/orders")
            .then(res => res.json())
            .then(data => {
                if (!data.error && Array.isArray(data.orders)) {
                    setOrders(data.orders);
                    setNextCursor(typeof data.next_cursor === "string" ? data.next_cursor : null);
                }
                setLoadingOrders(false);
            })
            .catch(() => setLoadingOrders(false));
    }, [status, session?.user?.email]);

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
            }
        } catch {}
        setLoadingOlder(false);
    };

    function formatUnixTimestamp(timestamp) {
        const date = new Date(Number(timestamp) * 1000);
        const pad = (n) => n.toString().padStart(2, '0');
        return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} at ${pad(date.getHours())}:${pad(date.getMinutes())}`;
    }

    if (status !== "authenticated") return <RedirectingNotice status={status} />;

    return (
        <main className={pageClass}>
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
                <PageHeader back={{ href: "/app", label: "Dashboard" }} eyebrow="ORDERS" title="All orders" description="Every order across the shops you own or help run, newest first." />

                <div className="mt-4 grid grid-cols-1 gap-2">
                    {loadingOrders && (<><RowSkeleton /><RowSkeleton /><RowSkeleton /></>)}
                    {!loadingOrders && orders.length === 0 && (
                        <EmptyState icon={faBagShopping} title="No orders yet" text="Orders show up here as soon as a player buys something in one of your stores." />
                    )}
                    {!loadingOrders && orders.map((order, index) => (
                        <Link
                            key={order.id}
                            href={`/app/shop/${order.shop_id}/orders/${order.id}`}
                            style={{ "--i": Math.min(index, 10) }}
                            className={`qs-rise group flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#0d0d0f] p-4 transition-colors duration-200 hover:border-purple-500/40 ${focusRing}`}
                        >
                            <span className="flex min-w-0 items-center gap-2 font-mono text-xs text-white/40">
                                <FontAwesomeIcon icon={faClock} aria-hidden="true" />
                                <span className="truncate">{formatUnixTimestamp(order.date)}</span>
                            </span>
                            <span className="flex shrink-0 items-center gap-3">
                                <span className="font-bold tabular-nums text-white">{formatMoney(order.price, order.currency)}</span>
                                <FontAwesomeIcon icon={faChevronRight} className="text-[10px] text-white/25 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-white/60 motion-reduce:transition-none" aria-hidden="true" />
                            </span>
                        </Link>
                    ))}
                    {!loadingOrders && nextCursor && (
                        <button type="button" onClick={loadOlder} disabled={loadingOlder} className={`${secondaryButton} mt-2 justify-self-center`}>
                            {loadingOlder && <span className="loader-sm" aria-hidden="true" />}
                            {loadingOlder ? "Loading" : "Load older orders"}
                        </button>
                    )}
                </div>
            </div>
        </main>
    );
}
