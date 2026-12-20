"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { useSession, signIn } from "next-auth/react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faCheck, faXmark, faRotateLeft, faCheckDouble } from "@fortawesome/free-solid-svg-icons";
import { formatMoney } from "@/lib/currencies";
import { usePopup } from "@/components/PopUpContext";
import { useToast } from "@/components/ToastContext";
import { Badge, EmptyState, ErrorState, PageHeader, RedirectingNotice, dangerButton, focusRing, labelClass, pageClass, secondaryButton, textLink } from "@/components/dash/ui";

function Row({ label, children, mono }) {
    return (
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/5 py-3 last:border-b-0">
            <span className={labelClass}>{label}</span>
            <span className={`min-w-0 break-all text-sm font-bold text-white ${mono ? "font-mono" : ""}`}>{children}</span>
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
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const loading = loadedId !== orderId;
    const [refunding, setRefunding] = useState(false);
    const refundAttempt = useRef(null);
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
                // One attempt id per refund: a retry after an unconfirmed answer reuses it, so Stripe never refunds twice.
                // After Stripe refused, the next try gets a new one, because Stripe keeps the refusal under the old id.
                refundAttempt.current ??= crypto.randomUUID();
                const res = await fetch(`/api/orders/${orderId}/refund`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ attempt: refundAttempt.current }),
                });
                const data = await res.json();
                if (data.error) {
                    if (data.retry !== "same") refundAttempt.current = null;
                    toast("Refund failed", data.message || "Please try again.", { type: "error" });
                } else {
                    refundAttempt.current = null;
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
            fetch(`/api/orders/${orderId}`, { cache: "no-store" })
                .then(async (res) => {
                    const data = await res.json().catch(() => null);
                    if (!active) return;
                    const missing = res.status === 404 || res.status === 403;
                    if (!missing && (!res.ok || !data || data.error)) throw new Error("order");
                    setFailed(false);
                    setOrder(!missing && data.order ? data.order : null);
                    setLoadedId(orderId);
                })
                .catch(() => {
                    if (!active) return;
                    setOrder(null);
                    setFailed(true);
                    setLoadedId(orderId);
                });
            return () => { active = false; };
        }
    }, [status, session?.user?.email, orderId, attempt]);

    const retry = () => {
        setLoadedId(null);
        setAttempt((value) => value + 1);
    };

    const formatUnixTimestamp = (timestamp) => {
        const date = new Date(Number(timestamp) * 1000);
        const pad = (n) => n.toString().padStart(2, '0');
        return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} at ${pad(date.getHours())}:${pad(date.getMinutes())}`;
    };

    if (status !== "authenticated" || loading) return <RedirectingNotice status={status === "unauthenticated" ? status : "loading"} />;

    if (!order && failed) {
        return (
            <main className={pageClass}>
                <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
                    <PageHeader back={{ href: `/app/shop/${id}/orders`, label: "Orders" }} eyebrow="ORDER" title="Order" />
                    <ErrorState title="The order could not be loaded" text="Check your connection and try again." onRetry={retry} />
                </div>
            </main>
        );
    }

    if (!order) {
        return (
            <main className={pageClass}>
                <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
                    <PageHeader back={{ href: `/app/shop/${id}/orders`, label: "Orders" }} eyebrow="ORDER" title="Order not found" />
                    <EmptyState
                        title="This order does not exist, or it belongs to another account."
                        action={
                            <Link href={`/app/shop/${id}/orders`} className={secondaryButton}>
                                Back to orders
                            </Link>
                        }
                    />
                </div>
            </main>
        );
    }

    const displayOrderId = order.id.startsWith("order_") ? order.id.slice(6) : order.id;
    const delivered = order.delivered === "1";
    const items = Array.isArray(order.items) ? order.items : [];

    return (
        <main className={pageClass}>
            <div className="mx-auto w-full max-w-3xl">
                <PageHeader back={{ href: `/app/shop/${id}/orders`, label: "Orders" }} eyebrow="ORDER" title={<span className="font-mono">#{displayOrderId}</span>} />

                <div className="mt-8 flex flex-col gap-4">
                    <div className="qs-rise flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-white/[0.08] qs-surface p-5 sm:p-8">
                        <div>
                            <p className={labelClass}>PAID</p>
                            <p className="mt-2 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-white sm:text-[28px]">{formatMoney(order.price, order.currency)}</p>
                        </div>
                        <Badge tone={delivered ? "success" : order.held ? "danger" : "warning"}>
                            <FontAwesomeIcon icon={delivered ? faCheck : faXmark} aria-hidden="true" />
                            {delivered ? (order.manual ? "Delivered by hand" : "Delivered") : order.held ? "Held: disputed" : "Not delivered"}
                        </Badge>
                    </div>

                    {order.dispute && (
                        <div className={`rounded-2xl border qs-surface p-5 sm:p-8 ${order.dispute === "open" ? "border-amber-400/30" : "border-white/[0.08]"}`}>
                            <p className="font-mono text-[10px] tracking-[0.14em] text-amber-300/80">DISPUTE</p>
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
                            {order.dispute === "open" && (
                                <Link href="/docs#disputes" className={`${textLink} mt-5`}>
                                    How to answer a dispute
                                    <FontAwesomeIcon icon={faArrowRight} className="text-[10px]" aria-hidden="true" />
                                </Link>
                            )}
                        </div>
                    )}

                    <div className="rounded-2xl border border-white/[0.08] qs-surface p-5 sm:p-8">
                        <p className={labelClass}>
                            ITEMS{items.length > 0 ? ` (${items.reduce((n, i) => n + (i.qty || 1), 0)})` : ""}
                        </p>
                        <div className="mt-4 flex flex-col gap-2">
                            {items.length > 0 ? (
                                items.map((it, idx) => {
                                    const line = (
                                        <div className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-white/5 p-4">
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
                                        <Link key={idx} href={`/app/shop/${id}/products/${it.productId}`} className={`block rounded-xl transition-opacity duration-200 hover:opacity-80 ${focusRing}`}>
                                            {line}
                                        </Link>
                                    ) : (
                                        <div key={idx}>{line}</div>
                                    );
                                })
                            ) : (
                                <div className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-white/5 p-4">
                                    <p className="truncate font-bold text-white">{order.product}</p>
                                    <span className="shrink-0 font-bold text-white">{formatMoney(order.price, order.currency)}</span>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="rounded-2xl border border-white/[0.08] qs-surface p-5 sm:p-8">
                            <p className={labelClass}>CUSTOMER</p>
                            <div className="mt-4">
                                <Row label="IN-GAME NAME">{order.nickname || "-"}</Row>
                                <Row label="EMAIL">{order.customer || "-"}</Row>
                                <Row label="TOTAL">{formatMoney(order.price, order.currency)}</Row>
                            </div>
                        </div>

                        <div className="rounded-2xl border border-white/[0.08] qs-surface p-5 sm:p-8">
                            <p className={labelClass}>DETAILS</p>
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
                        <div className="rounded-2xl border border-white/[0.08] qs-surface p-5 sm:p-8">
                            <p className={labelClass}>DELIVERIES</p>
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
                        <div className="rounded-2xl border border-amber-400/30 qs-surface p-5 sm:p-8">
                            <p className="font-mono text-[10px] tracking-[0.14em] text-amber-300/80">DELIVER BY HAND</p>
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
                            <div className="rounded-2xl border border-white/[0.08] qs-surface p-5 sm:p-8">
                                <div className="flex items-center justify-between gap-4">
                                    <p className={labelClass}>DELIVERY COMMANDS</p>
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
                                                className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-black/40 px-4 py-3"
                                            >
                                                <span className="mt-px select-none font-mono text-xs font-bold text-purple-500">&gt;</span>
                                                <code className="flex-1 break-all font-mono text-xs text-white/70">{cmd}</code>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <pre className="mt-4 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-white/[0.08] bg-black/40 p-4 font-mono text-xs text-white/50">
                                        {order.actions}
                                    </pre>
                                )}
                            </div>
                        );
                    })()}

                    {order.manual ? (
                        <div className="rounded-2xl border border-white/[0.08] qs-surface p-5 sm:p-8">
                            <p className={labelClass}>DELIVERY</p>
                            <p className="mt-4 text-sm font-medium text-white/50">
                                Marked as delivered by hand{order.manual.by_you ? " by you" : " by the shop owner"}
                                {order.manual.at ? ` on ${formatUnixTimestamp(order.manual.at)}` : ""}. The plugin does not run it.
                            </p>
                        </div>
                    ) : (
                        order.owned && !delivered && !order.refunded_at && !order.held && (
                            <div className="rounded-2xl border border-white/[0.08] qs-surface p-5 sm:p-8">
                                <p className={labelClass}>DELIVERY</p>
                                <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                                    <p className="max-w-md text-sm font-medium text-white/40">
                                        Handed the items out yourself, or the plugin cannot deliver this order? Mark it as delivered and the plugin never runs it.
                                    </p>
                                    <button type="button" onClick={markDelivered} disabled={marking} className={`${secondaryButton} shrink-0`}>
                                        {marking ? (
                                            <><span className="loader-sm" aria-hidden="true" /> Saving</>
                                        ) : (
                                            <><FontAwesomeIcon icon={faCheckDouble} className="text-xs" aria-hidden="true" /> Mark as delivered</>
                                        )}
                                    </button>
                                </div>
                            </div>
                        )
                    )}

                    {order.price > 0 && (
                        <div className="rounded-2xl border border-red-500/20 qs-surface p-5 sm:p-8">
                            <p className="font-mono text-[10px] tracking-[0.14em] text-red-400/80">REFUND</p>
                            {order.refunded_at ? (
                                <p className="mt-4 text-sm font-medium text-white/50">
                                    Refunded on {formatUnixTimestamp(order.refunded_at)}. {formatMoney(order.price, order.currency)} returned to the buyer.
                                </p>
                            ) : (
                                <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                                    <p className="text-sm font-medium text-white/40">
                                        Return {formatMoney(order.price, order.currency)} to the buyer through Stripe.{" "}
                                        <Link href="/docs#minors-and-refunds" className="font-bold text-white/60 underline-offset-2 hover:text-white hover:underline">When to refund</Link>
                                    </p>
                                    <button type="button" onClick={doRefund} disabled={refunding} className={`${dangerButton} shrink-0`}>
                                        {refunding ? (
                                            <><span className="loader-sm" aria-hidden="true" /> Refunding</>
                                        ) : (
                                            <><FontAwesomeIcon icon={faRotateLeft} className="text-xs" aria-hidden="true" /> Refund order</>
                                        )}
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </main>
    );
}
