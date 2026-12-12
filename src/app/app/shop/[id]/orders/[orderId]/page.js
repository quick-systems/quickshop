"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useSession, signIn } from "next-auth/react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faCheck, faXmark, faRotateLeft, faCheckDouble } from "@fortawesome/free-solid-svg-icons";
import { formatMoney } from "@/lib/currencies";
import { usePopup } from "@/components/PopUpContext";
import { useToast } from "@/components/ToastContext";

function Row({ label, children, mono }) {
    return (
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/5 py-3 last:border-b-0">
            <span className="font-mono text-[10px] tracking-[0.2em] text-white/30">{label}</span>
            <span className={`text-sm font-bold text-white ${mono ? "font-mono" : ""}`}>{children}</span>
        </div>
    );
}

export default function OrderDetailPage() {
    const { id, orderId } = useParams();
    const { data: session, status } = useSession();
    const { showPopup } = usePopup();
    const { toast } = useToast();
    const [order, setOrder] = useState(null);
    const [loadedId, setLoadedId] = useState(null);
    const loading = loadedId !== orderId;
    const [mounted, setMounted] = useState(false);
    const [refunding, setRefunding] = useState(false);
    const [marking, setMarking] = useState(false);

    const markDelivered = () => {
        const run = async () => {
            setMarking(true);
            try {
                const res = await fetch(`/api/orders/${orderId}/deliver`, { method: "POST" });
                const data = await res.json();
                if (data.error) {
                    toast("Could not mark it delivered", data.message || "Please try again.", { type: "error" });
                } else {
                    const at = data.delivered_at ?? Math.floor(Date.now() / 1000);
                    setOrder((o) => ({ ...o, delivered: "1", delivered_at: at, manual: { at, by_you: true } }));
                    toast("Marked as delivered", "The plugin will not run this order.", { type: "success" });
                }
            } catch {
                toast("Could not mark it delivered", "Please try again.", { type: "error" });
            }
            setMarking(false);
        };
        showPopup(
            "Mark this order as delivered?",
            "Do this when you handed the items out yourself, or the plugin cannot deliver the order. The plugin will never run its commands, not even if it already has the order in its queue, and it stops blocking the deletion of the shop. This cannot be undone.",
            null,
            null,
            run,
            "Mark as delivered",
            "Cancel",
            true
        );
    };

    const doRefund = () => {
        const run = async () => {
            setRefunding(true);
            try {
                const res = await fetch(`/api/orders/${orderId}/refund`, { method: "POST" });
                const data = await res.json();
                if (data.error) {
                    toast("Refund failed", data.message || "Please try again.", { type: "error" });
                } else {
                    setOrder((o) => ({ ...o, refunded_at: Math.floor(Date.now() / 1000) }));
                    toast("Order refunded", "The buyer has been refunded through Stripe.", { type: "success" });
                }
            } catch {
                toast("Refund failed", "Please try again.", { type: "error" });
            }
            setRefunding(false);
        };
        showPopup(
            "Refund this order?",
            "The full amount is returned to the buyer through Stripe, including the platform fee. This cannot be undone. Items already delivered in-game are not removed.",
            null,
            null,
            run,
            "Refund order",
            "Keep it",
            true
        );
    };

    useEffect(() => {
        if (status === "unauthenticated") {
            signIn("discord", { callbackUrl: window.location.href });
            return;
        }

        if (status === "authenticated" && session?.user?.email && orderId) {
            let active = true;
            fetch(`/api/orders/${orderId}`)
                .then(res => res.json())
                .then(data => {
                    if (!active) return;
                    setOrder(!data.error && data.order ? data.order : null);
                    setLoadedId(orderId);
                })
                .catch(() => { if (active) { setOrder(null); setLoadedId(orderId); } });
            return () => { active = false; };
        }
    }, [status, session?.user?.email, orderId]);

    useEffect(() => {
        if (order) {
            const timer = setTimeout(() => setMounted(true), 60);
            return () => clearTimeout(timer);
        }
    }, [order]);

    const formatUnixTimestamp = (timestamp) => {
        const date = new Date(Number(timestamp) * 1000);
        const pad = (n) => n.toString().padStart(2, '0');
        return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} at ${pad(date.getHours())}:${pad(date.getMinutes())}`;
    };

    if (status === "loading" || loading) {
        return (
            <div className="flex h-screen items-center justify-center md:pl-72">
                <div className="loader"></div>
            </div>
        );
    }

    if (!order) {
        return (
            <div className="min-h-screen px-6 pt-20 md:pl-72 md:pt-10">
                <div className="mx-auto max-w-2xl rounded-2xl border border-red-500/30 bg-[#0d0d0f] p-8">
                    <h1 className="text-lg font-bold text-white">Order not found</h1>
                    <p className="mt-2 text-sm font-medium text-white/40">
                        This order does not exist, or it belongs to another account.
                    </p>
                    <Link
                        href={`/app/shop/${id}/orders`}
                        className="mt-6 inline-flex rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
                    >
                        Back to orders
                    </Link>
                </div>
            </div>
        );
    }

    const displayOrderId = order.id.startsWith("order_") ? order.id.slice(6) : order.id;
    const delivered = order.delivered === "1";
    const items = Array.isArray(order.items) ? order.items : [];

    return (
        <div className="min-h-screen px-6 pb-16 pt-20 md:pl-72 md:pt-10">
            <div
                className={`mx-auto w-full max-w-3xl transition-[opacity,transform] duration-500 ${
                    mounted ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
                }`}
            >
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <p className="font-mono text-xs tracking-[0.3em] text-purple-500">ORDER</p>
                        <h1 className="mt-3 font-mono text-2xl font-black text-white">#{displayOrderId}</h1>
                    </div>
                    <Link
                        href={`/app/shop/${id}/orders`}
                        className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
                    >
                        <FontAwesomeIcon icon={faArrowLeft} className="mr-2 text-xs" /> Back
                    </Link>
                </div>

                <div className="mt-8 flex flex-col gap-4">
                    <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
                        <div>
                            <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">PAID</p>
                            <p className="mt-2 text-3xl font-black text-white">{formatMoney(order.price, order.currency)}</p>
                        </div>
                        <div
                            className={`flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-bold ${
                                delivered
                                    ? "border-purple-500/40 text-purple-500"
                                    : "border-white/10 text-white/40"
                            }`}
                        >
                            <FontAwesomeIcon icon={delivered ? faCheck : faXmark} className="text-xs" />
                            {delivered ? (order.manual ? "Delivered by hand" : "Delivered") : order.held ? "Held: disputed" : "Not delivered"}
                        </div>
                    </div>

                    {order.dispute && (
                        <div className={`rounded-2xl border bg-[#0d0d0f] p-8 ${order.dispute === "open" ? "border-amber-400/30" : "border-white/10"}`}>
                            <p className="font-mono text-[10px] tracking-[0.3em] text-amber-300/70">DISPUTE</p>
                            <p className="mt-4 text-sm font-medium text-white/50">
                                {order.dispute === "open"
                                    ? `The buyer disputed this payment${order.disputed_at ? ` on ${formatUnixTimestamp(order.disputed_at)}` : ""}.${order.held ? " The plugin will not deliver the order until Stripe closes the dispute." : ""} Respond to it in your Stripe Dashboard.`
                                    : order.dispute === "won"
                                    ? `Stripe closed the dispute in your favour${order.dispute_closed_at ? ` on ${formatUnixTimestamp(order.dispute_closed_at)}` : ""}.`
                                    : order.dispute === "lost"
                                    ? `Stripe closed the dispute in the buyer's favour${order.dispute_closed_at ? ` on ${formatUnixTimestamp(order.dispute_closed_at)}` : ""}, so the order counts as refunded.`
                                    : `Stripe closed the dispute${order.dispute_closed_at ? ` on ${formatUnixTimestamp(order.dispute_closed_at)}` : ""}.`}
                            </p>
                            {order.dispute_status && (
                                <p className="mt-2 font-mono text-xs text-white/30">Stripe status: {order.dispute_status}</p>
                            )}
                        </div>
                    )}

                    <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
                        <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">
                            ITEMS{items.length > 0 ? ` (${items.reduce((n, i) => n + (i.qty || 1), 0)})` : ""}
                        </p>
                        <div className="mt-4 flex flex-col gap-2">
                            {items.length > 0 ? (
                                items.map((it, idx) => {
                                    const line = (
                                        <div className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/5 p-4">
                                            <div className="min-w-0">
                                                <p className="truncate font-bold text-white">{it.name}</p>
                                                <p className="mt-1 font-mono text-xs text-white/30">
                                                    {it.qty} × {formatMoney(it.price, order.currency)}
                                                </p>
                                            </div>
                                            <span className="shrink-0 font-bold text-white">
                                                {formatMoney((it.price || 0) * (it.qty || 1), order.currency)}
                                            </span>
                                        </div>
                                    );
                                    return it.productId ? (
                                        <Link key={idx} href={`/app/shop/${id}/products/${it.productId}`} className="block transition-colors duration-200 hover:opacity-80">
                                            {line}
                                        </Link>
                                    ) : (
                                        <div key={idx}>{line}</div>
                                    );
                                })
                            ) : (
                                <div className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/5 p-4">
                                    <p className="truncate font-bold text-white">{order.product}</p>
                                    <span className="shrink-0 font-bold text-white">{formatMoney(order.price, order.currency)}</span>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
                            <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">CUSTOMER</p>
                            <div className="mt-4">
                                <Row label="IN-GAME NAME">{order.nickname || "-"}</Row>
                                <Row label="EMAIL">{order.customer || "-"}</Row>
                                <Row label="TOTAL">{formatMoney(order.price, order.currency)}</Row>
                            </div>
                        </div>

                        <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
                            <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">DETAILS</p>
                            <div className="mt-4">
                                <Row label="ORDERED" mono>{formatUnixTimestamp(order.date)}</Row>
                                <Row label="DELIVERED" mono>{order.delivered_at ? formatUnixTimestamp(order.delivered_at) : "-"}</Row>
                                {(order.server_mode || order.server_ip) && (
                                    <Row label="SERVER" mono>
                                        {order.server_mode
                                            ? `${order.server_mode} (${order.server_ip})`
                                            : order.server_ip}
                                    </Row>
                                )}
                                <Row label="ORDER ID" mono>{order.id}</Row>
                            </div>
                        </div>
                    </div>

                    {Array.isArray(order.parts) && order.parts.length > 0 && (
                        <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
                            <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">DELIVERIES</p>
                            <p className="mt-4 text-sm font-medium text-white/50">
                                A server mode changed while the buyer was paying, so this order&apos;s products belong to different servers. Each server delivers its own part.
                            </p>
                            <div className="mt-4">
                                {order.parts.map((part, index) => (
                                    <Row key={index} label={part.server_mode ? part.server_mode.toUpperCase() : part.server_ip ? "SERVER" : "ANY SERVER"} mono>
                                        {part.server_ip || "no address"} · {part.commands} command{part.commands === 1 ? "" : "s"} · {part.delivered ? "delivered" : "waiting"}
                                    </Row>
                                ))}
                            </div>
                        </div>
                    )}

                    {order.unroutable && !delivered && !order.refunded_at && (
                        <div className="rounded-2xl border border-amber-400/30 bg-[#0d0d0f] p-8">
                            <p className="font-mono text-[10px] tracking-[0.3em] text-amber-300/70">DELIVER BY HAND</p>
                            <p className="mt-4 text-sm font-medium text-white/50">
                                This order spans the servers {order.server_ip} and was recorded before quickshop split such orders, so no plugin delivers it. Run its commands yourself on the right servers, then mark it as delivered below.
                            </p>
                        </div>
                    )}

                    {order.actions && (() => {
                        let commands = [];
                        try {
                            const arr = JSON.parse(order.actions);
                            if (Array.isArray(arr)) {
                                commands = arr
                                    .map((a) => (typeof a === "string" ? a : a?.command))
                                    .filter(Boolean);
                            }
                        } catch {
                            commands = [];
                        }

                        return (
                            <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
                                <div className="flex items-center justify-between gap-4">
                                    <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">DELIVERY COMMANDS</p>
                                    {commands.length > 0 && (
                                        <span className="font-mono text-[10px] text-white/30">
                                            {commands.length} command{commands.length === 1 ? "" : "s"}
                                        </span>
                                    )}
                                </div>
                                {commands.length > 0 ? (
                                    <div className="mt-4 flex flex-col gap-2">
                                        {commands.map((cmd, i) => (
                                            <div
                                                key={i}
                                                className="flex items-start gap-3 rounded-xl border border-white/10 bg-black/40 px-4 py-3"
                                            >
                                                <span className="mt-px select-none font-mono text-xs font-bold text-purple-500">&gt;</span>
                                                <code className="flex-1 break-all font-mono text-xs text-white/70">{cmd}</code>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <pre className="mt-4 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-white/10 bg-black/40 p-4 font-mono text-xs text-white/50">
                                        {order.actions}
                                    </pre>
                                )}
                            </div>
                        );
                    })()}

                    {order.manual ? (
                        <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
                            <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">DELIVERY</p>
                            <p className="mt-4 text-sm font-medium text-white/50">
                                Marked as delivered by hand{order.manual.by_you ? " by you" : " by the shop owner"}
                                {order.manual.at ? ` on ${formatUnixTimestamp(order.manual.at)}` : ""}. The plugin does not run it.
                            </p>
                        </div>
                    ) : (
                        order.owned && !delivered && !order.refunded_at && !order.held && (
                            <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
                                <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">DELIVERY</p>
                                <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                                    <p className="max-w-md text-sm font-medium text-white/40">
                                        Handed the items out yourself, or the plugin cannot deliver this order? Mark it as delivered and the plugin never runs it.
                                    </p>
                                    <button
                                        onClick={markDelivered}
                                        disabled={marking}
                                        className="shrink-0 cursor-pointer rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        {marking ? (
                                            <><span className="loader-sm mr-2" /> Saving</>
                                        ) : (
                                            <><FontAwesomeIcon icon={faCheckDouble} className="mr-2 text-xs" /> Mark as delivered</>
                                        )}
                                    </button>
                                </div>
                            </div>
                        )
                    )}

                    {order.price > 0 && (
                        <div className="rounded-2xl border border-red-500/20 bg-[#0d0d0f] p-8">
                            <p className="font-mono text-[10px] tracking-[0.3em] text-red-400/70">REFUND</p>
                            {order.refunded_at ? (
                                <p className="mt-4 text-sm font-medium text-white/50">
                                    Refunded on {formatUnixTimestamp(order.refunded_at)} - {formatMoney(order.price, order.currency)} returned to the buyer.
                                </p>
                            ) : (
                                <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                                    <p className="text-sm font-medium text-white/40">
                                        Return {formatMoney(order.price, order.currency)} to the buyer through Stripe.
                                    </p>
                                    <button
                                        onClick={doRefund}
                                        disabled={refunding}
                                        className="shrink-0 cursor-pointer rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2 text-sm font-bold text-red-400 transition-colors duration-200 hover:border-red-500/60 hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        {refunding ? (
                                            <><span className="loader-sm mr-2" /> Refunding</>
                                        ) : (
                                            <><FontAwesomeIcon icon={faRotateLeft} className="mr-2 text-xs" /> Refund order</>
                                        )}
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
