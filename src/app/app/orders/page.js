"use client";

import { signIn, useSession } from "next-auth/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faClock, faArrowLeft } from "@fortawesome/free-solid-svg-icons";
import { RowSkeleton } from "@/components/Skeleton";
import { formatMoney } from "@/lib/currencies";

export default function Transactions() {
    const { data: session, status } = useSession();
    const [orders, setOrders] = useState([]);
    const [loadingOrders, setLoadingOrders] = useState(true);
    const [nextCursor, setNextCursor] = useState(null);
    const [loadingOlder, setLoadingOlder] = useState(false);
    const [mounted, setMounted] = useState(false);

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
        } catch {
            // The button stays, so the seller can try again.
        }
        setLoadingOlder(false);
    };

    useEffect(() => {
        const timer = setTimeout(() => setMounted(true), 60);
        return () => clearTimeout(timer);
    }, []);

    function formatUnixTimestamp(timestamp) {
        const date = new Date(Number(timestamp) * 1000);
        const pad = (n) => n.toString().padStart(2, '0');
        return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} at ${pad(date.getHours())}:${pad(date.getMinutes())}`;
    }

    return (
        <div className="min-h-screen px-6 pb-16 pt-20 md:pl-72 md:pt-10">
            <div
                className={`mx-auto w-full max-w-3xl transition-[opacity,transform] duration-500 ${
                    mounted ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
                }`}
            >
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <p className="font-mono text-xs tracking-[0.3em] text-purple-500">ORDERS</p>
                        <h1 className="mt-3 text-3xl font-black text-white">All orders</h1>
                    </div>
                    <Link
                        href="/app"
                        className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
                    >
                        <FontAwesomeIcon icon={faArrowLeft} className="mr-2 text-xs" /> Back
                    </Link>
                </div>

                <div className="mt-8 grid gap-2">
                    {loadingOrders && (<><RowSkeleton /><RowSkeleton /><RowSkeleton /></>)}
                    {!loadingOrders && orders.length === 0 && (
                        <p className="rounded-xl border border-dashed border-white/10 px-4 py-10 text-center text-sm font-medium text-white/30">
                            You have no orders yet.
                        </p>
                    )}
                    {!loadingOrders && orders.map(order => (
                        <Link
                            key={order.id}
                            href={`/app/shop/${order.shop_id}/orders/${order.id}`}
                            className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#0d0d0f] p-4 transition-colors duration-200 hover:border-purple-500/40"
                        >
                            <span className="flex min-w-0 items-center gap-2 font-mono text-xs text-white/40">
                                <FontAwesomeIcon icon={faClock} />
                                <span className="truncate">{formatUnixTimestamp(order.date)}</span>
                            </span>
                            <span className="shrink-0 font-bold text-white">
                                {formatMoney(order.price, order.currency)}
                            </span>
                        </Link>
                    ))}
                    {!loadingOrders && nextCursor && (
                        <button
                            type="button"
                            onClick={loadOlder}
                            disabled={loadingOlder}
                            className="mt-2 justify-self-center rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white disabled:opacity-50"
                        >
                            {loadingOlder ? "Loading" : "Load older orders"}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
