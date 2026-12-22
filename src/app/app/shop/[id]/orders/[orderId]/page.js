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
import { useT } from "@/components/i18n/I18nProvider";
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
    const t = useT();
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
                    toast(t("Could not mark it delivered"), t.api(data.message, "Please try again."), { type: "error" });
                } else {
                    const at = data.delivered_at ?? Math.floor(Date.now() / 1000);
                    setOrder((o) => ({ ...o, delivered: "1", delivered_at: at, manual: { at, by_you: true } }));
                    toast(t("Marked as delivered"), t("The plugin will not run this order."), { type: "success" });
                }
            } catch {
                toast(t("Could not mark it delivered"), t("Please try again."), { type: "error" });
            }
            setMarking(false);
        };
        showPopup(
            t("Mark this order as delivered?"),
            t("Do this when you handed the items out yourself, or the plugin cannot deliver the order. The plugin will never run its commands, not even if it already has the order in its queue, and it stops blocking the deletion of the shop. This cannot be undone."),
            null,
            null,
            run,
            t("Mark as delivered"),
            t("Cancel"),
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
                    toast(t("Refund failed"), t.api(data.message, "Please try again."), { type: "error" });
                } else {
                    refundAttempt.current = null;
                    setOrder((o) => ({ ...o, refunded_at: Math.floor(Date.now() / 1000) }));
                    toast(t("Order refunded"), t("The buyer has been refunded through Stripe."), { type: "success" });
                }
            } catch {
                toast(t("Refund failed"), t("Please try again."), { type: "error" });
            }
            setRefunding(false);
        };
        showPopup(
            t("Refund this order?"),
            t("The full amount is returned to the buyer through Stripe, including the platform fee. This cannot be undone. Items already delivered in-game are not removed."),
            null,
            null,
            run,
            t("Refund order"),
            t("Keep it"),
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
        return t("{date} at {time}", { date: `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`, time: `${pad(date.getHours())}:${pad(date.getMinutes())}` });
    };

    if (status !== "authenticated" || loading) return <RedirectingNotice status={status === "unauthenticated" ? status : "loading"} />;

    if (!order && failed) {
        return (
            <main className={pageClass}>
                <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
                    <PageHeader back={{ href: `/app/shop/${id}/orders`, label: t("Orders") }} eyebrow={t("ORDER")} title={t("Order")} />
                    <ErrorState title={t("The order could not be loaded")} text={t("Check your connection and try again.")} onRetry={retry} />
                </div>
            </main>
        );
    }

    if (!order) {
        return (
            <main className={pageClass}>
                <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
                    <PageHeader back={{ href: `/app/shop/${id}/orders`, label: t("Orders") }} eyebrow={t("ORDER")} title={t("Order not found")} />
                    <EmptyState
                        title={t("This order does not exist, or it belongs to another account.")}
                        action={
                            <Link href={`/app/shop/${id}/orders`} className={secondaryButton}>
                                {t("Back to orders")}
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
                <PageHeader back={{ href: `/app/shop/${id}/orders`, label: t("Orders") }} eyebrow={t("ORDER")} title={<span className="font-mono">#{displayOrderId}</span>} />

                <div className="mt-8 flex flex-col gap-4">
                    <div className="qs-rise flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-white/[0.08] qs-surface p-5 sm:p-8">
                        <div>
                            <p className={labelClass}>{t("PAID")}</p>
                            <p className="mt-2 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-white sm:text-[28px]">{formatMoney(order.price, order.currency)}</p>
                        </div>
                        <Badge tone={delivered ? "success" : order.held ? "danger" : "warning"}>
                            <FontAwesomeIcon icon={delivered ? faCheck : faXmark} aria-hidden="true" />
                            {delivered ? (order.manual ? t("Delivered by hand") : t("Delivered")) : order.held ? t("Held: disputed") : t("Not delivered")}
                        </Badge>
                    </div>

                    {order.dispute && (
                        <div className={`rounded-2xl border qs-surface p-5 sm:p-8 ${order.dispute === "open" ? "border-amber-400/30" : "border-white/[0.08]"}`}>
                            <p className="font-mono text-[10px] tracking-[0.14em] text-amber-300/80">{t("DISPUTE")}</p>
                            <p className="mt-4 text-sm font-medium text-white/50">
                                {order.dispute === "open"
                                    ? `${order.disputed_at ? t("The buyer disputed this payment on {date}.", { date: formatUnixTimestamp(order.disputed_at) }) : t("The buyer disputed this payment.")}${order.held ? ` ${t("The plugin will not deliver the order until Stripe closes the dispute.")}` : ""} ${t("Respond to it in your Stripe Dashboard.")}`
                                    : order.dispute === "won"
                                    ? order.dispute_closed_at ? t("Stripe closed the dispute in your favour on {date}.", { date: formatUnixTimestamp(order.dispute_closed_at) }) : t("Stripe closed the dispute in your favour.")
                                    : order.dispute === "lost"
                                    ? order.dispute_closed_at ? t("Stripe closed the dispute in the buyer's favour on {date}, so the order counts as refunded.", { date: formatUnixTimestamp(order.dispute_closed_at) }) : t("Stripe closed the dispute in the buyer's favour, so the order counts as refunded.")
                                    : order.dispute_closed_at ? t("Stripe closed the dispute on {date}.", { date: formatUnixTimestamp(order.dispute_closed_at) }) : t("Stripe closed the dispute.")}
                            </p>
                            {order.dispute_status && (
                                <p className="mt-2 font-mono text-xs text-white/30">{t("Stripe status: {status}", { status: order.dispute_status })}</p>
                            )}
                            {order.dispute === "open" && (
                                <Link href="/docs#disputes" className={`${textLink} mt-5`}>
                                    {t("How to answer a dispute")}
                                    <FontAwesomeIcon icon={faArrowRight} className="text-[10px]" aria-hidden="true" />
                                </Link>
                            )}
                        </div>
                    )}

                    <div className="rounded-2xl border border-white/[0.08] qs-surface p-5 sm:p-8">
                        <p className={labelClass}>
                            {t("ITEMS")}{items.length > 0 ? ` (${items.reduce((n, i) => n + (i.qty || 1), 0)})` : ""}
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
                            <p className={labelClass}>{t("CUSTOMER")}</p>
                            <div className="mt-4">
                                <Row label={t("IN-GAME NAME")}>{order.nickname || "-"}</Row>
                                <Row label={t("EMAIL")}>{order.customer || "-"}</Row>
                                <Row label={t("TOTAL")}>{formatMoney(order.price, order.currency)}</Row>
                            </div>
                        </div>

                        <div className="rounded-2xl border border-white/[0.08] qs-surface p-5 sm:p-8">
                            <p className={labelClass}>{t("DETAILS")}</p>
                            <div className="mt-4">
                                <Row label={t("ORDERED")} mono>{formatUnixTimestamp(order.date)}</Row>
                                <Row label={t("DELIVERED")} mono>{order.delivered_at ? formatUnixTimestamp(order.delivered_at) : "-"}</Row>
                                {(order.server_mode || order.server_ip) && (
                                    <Row label={t("SERVER")} mono>
                                        {order.server_mode
                                            ? `${order.server_mode} (${order.server_ip})`
                                            : order.server_ip}
                                    </Row>
                                )}
                                <Row label={t("ORDER ID")} mono>{order.id}</Row>
                            </div>
                        </div>
                    </div>

                    {Array.isArray(order.parts) && order.parts.length > 0 && (
                        <div className="rounded-2xl border border-white/[0.08] qs-surface p-5 sm:p-8">
                            <p className={labelClass}>{t("DELIVERIES")}</p>
                            <p className="mt-4 text-sm font-medium text-white/50">
                                {t("A server mode changed while the buyer was paying, so this order's products belong to different servers. Each server delivers its own part.")}
                            </p>
                            <div className="mt-4">
                                {order.parts.map((part, index) => (
                                    <Row key={index} label={part.server_mode ? part.server_mode.toUpperCase() : part.server_ip ? t("SERVER") : t("ANY SERVER")} mono>
                                        {part.server_ip || t("no address")} · {t.n(part.commands, "{count} command", "{count} commands")} · {part.delivered ? t("delivered") : t("waiting")}
                                    </Row>
                                ))}
                            </div>
                        </div>
                    )}

                    {order.unroutable && !delivered && !order.refunded_at && (
                        <div className="rounded-2xl border border-amber-400/30 qs-surface p-5 sm:p-8">
                            <p className="font-mono text-[10px] tracking-[0.14em] text-amber-300/80">{t("DELIVER BY HAND")}</p>
                            <p className="mt-4 text-sm font-medium text-white/50">
                                {t("This order spans the servers {servers} and was recorded before quickshop split such orders, so no plugin delivers it. Run its commands yourself on the right servers, then mark it as delivered below.", { servers: order.server_ip })}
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
                                    <p className={labelClass}>{t("DELIVERY COMMANDS")}</p>
                                    {commands.length > 0 && (
                                        <span className="font-mono text-[10px] text-white/30">
                                            {t.n(commands.length, "{count} command", "{count} commands")}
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
                            <p className={labelClass}>{t("DELIVERY")}</p>
                            <p className="mt-4 text-sm font-medium text-white/50">
                                {order.manual.by_you
                                    ? order.manual.at
                                        ? t("Marked as delivered by hand by you on {date}. The plugin does not run it.", { date: formatUnixTimestamp(order.manual.at) })
                                        : t("Marked as delivered by hand by you. The plugin does not run it.")
                                    : order.manual.at
                                    ? t("Marked as delivered by hand by the shop owner on {date}. The plugin does not run it.", { date: formatUnixTimestamp(order.manual.at) })
                                    : t("Marked as delivered by hand by the shop owner. The plugin does not run it.")}
                            </p>
                        </div>
                    ) : (
                        order.owned && !delivered && !order.refunded_at && !order.held && (
                            <div className="rounded-2xl border border-white/[0.08] qs-surface p-5 sm:p-8">
                                <p className={labelClass}>{t("DELIVERY")}</p>
                                <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                                    <p className="max-w-md text-sm font-medium text-white/40">
                                        {t("Handed the items out yourself, or the plugin cannot deliver this order? Mark it as delivered and the plugin never runs it.")}
                                    </p>
                                    <button type="button" onClick={markDelivered} disabled={marking} className={`${secondaryButton} shrink-0`}>
                                        {marking ? (
                                            <><span className="loader-sm" aria-hidden="true" /> {t("Saving")}</>
                                        ) : (
                                            <><FontAwesomeIcon icon={faCheckDouble} className="text-xs" aria-hidden="true" /> {t("Mark as delivered")}</>
                                        )}
                                    </button>
                                </div>
                            </div>
                        )
                    )}

                    {order.price > 0 && (
                        <div className="rounded-2xl border border-red-500/20 qs-surface p-5 sm:p-8">
                            <p className="font-mono text-[10px] tracking-[0.14em] text-red-400/80">{t("REFUND")}</p>
                            {order.refunded_at ? (
                                <p className="mt-4 text-sm font-medium text-white/50">
                                    {t("Refunded on {date}. {amount} returned to the buyer.", { date: formatUnixTimestamp(order.refunded_at), amount: formatMoney(order.price, order.currency) })}
                                </p>
                            ) : (
                                <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                                    <p className="text-sm font-medium text-white/40">
                                        {t("Return {amount} to the buyer through Stripe. {link}", {
                                            amount: formatMoney(order.price, order.currency),
                                            link: (
                                                <Link key="link" href="/docs#minors-and-refunds" className="font-bold text-white/60 underline-offset-2 hover:text-white hover:underline">
                                                    {t("When to refund")}
                                                </Link>
                                            ),
                                        })}
                                    </p>
                                    <button type="button" onClick={doRefund} disabled={refunding} className={`${dangerButton} shrink-0`}>
                                        {refunding ? (
                                            <><span className="loader-sm" aria-hidden="true" /> {t("Refunding")}</>
                                        ) : (
                                            <><FontAwesomeIcon icon={faRotateLeft} className="text-xs" aria-hidden="true" /> {t("Refund order")}</>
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
