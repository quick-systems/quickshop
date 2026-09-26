"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useSession, signIn } from "next-auth/react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faClock } from "@fortawesome/free-solid-svg-icons";
import { RowSkeleton } from "@/components/Skeleton";
import { formatMoney } from "@/lib/currencies";

export default function OrdersPage() {
    const { data: session, status } = useSession();
    const { id } = useParams();
    const [orders, setOrders] = useState([]);
    const [shopName, setShopName] = useState("");
    const [loadedId, setLoadedId] = useState(null);
    const loading = loadedId !== id;
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        if (status === "unauthenticated") {
            signIn("discord", { callbackUrl: window.location.href });
            return;
        }

        if (status === "authenticated" && session?.user?.email && id) {
            let active = true;
            fetch(`/api/orders?shop_id=${id}`)
                .then(res => res.json())
                .then(data => {
                    if (!active) return;
                    setOrders(data.orders || []);
                    setShopName(data.shop_name || id);
                    setLoadedId(id);
                })
                .catch(() => { if (active) setLoadedId(id); });
            return () => { active = false; };
        }
    }, [status, session?.user?.email, id]);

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
                        <h1 className="mt-3 text-3xl font-black text-white">{shopName || "Shop orders"}</h1>
                    </div>
                    <Link
                        href={`/app/shop/${id}`}
                        className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
                    >
                        <FontAwesomeIcon icon={faArrowLeft} className="mr-2 text-xs" /> Back
                    </Link>
                </div>

                <div className="mt-8 grid gap-2">
                    {loading && (<><RowSkeleton /><RowSkeleton /><RowSkeleton /></>)}
                    {!loading && orders.length === 0 && (
                        <p className="rounded-xl border border-dashed border-white/10 px-4 py-10 text-center text-sm font-medium text-white/30">
                            No orders for this shop yet.
                        </p>
                    )}
                    {!loading && orders.map(order => (
                        <Link
                            key={order.id}
                            href={`/app/shop/${id}/orders/${order.id}`}
                            className={`flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#0d0d0f] p-4 transition-colors duration-200 hover:border-purple-500/40 ${
                                order.refunded ? "opacity-60" : ""
                            }`}
                        >
                            <span className="flex min-w-0 items-center gap-3">
                                <span
                                    title={
                                        order.refunded
                                            ? "Refunded"
                                            : order.delivered === "1"
                                            ? "Delivered"
                                            : "Pending delivery"
                                    }
                                    className={`h-2 w-2 shrink-0 rounded-full ${
                                        order.refunded
                                            ? "bg-white/30"
                                            : order.delivered === "1"
                                            ? "bg-green-500"
                                            : "bg-amber-500"
                                    }`}
                                />
                                <span className="min-w-0">
                                    <span className="flex items-center gap-2 truncate font-bold text-white">
                                        {order.product}
                                        {/* Refunded orders stay listed, so say why they are not in the total. */}
                                        {order.refunded && (
                                            <span className="shrink-0 rounded-full border border-white/15 px-2 py-0.5 text-[10px] font-bold text-white/40">
                                                REFUNDED
                                            </span>
                                        )}
                                    </span>
                                    <span className="mt-0.5 flex items-center gap-2 font-mono text-xs text-white/40">
                                        {order.nickname && <span className="truncate text-white/60">{order.nickname}</span>}
                                        <FontAwesomeIcon icon={faClock} className="text-[10px]" />
                                        <span className="truncate">{formatUnixTimestamp(order.date)}</span>
                                    </span>
                                </span>
                            </span>
                            <span
                                className={`shrink-0 font-bold ${
                                    order.refunded ? "text-white/40 line-through" : "text-white"
                                }`}
                            >
                                {formatMoney(order.price, order.currency)}
                            </span>
                        </Link>
                    ))}
                </div>
            </div>
        </div>
    );
}
