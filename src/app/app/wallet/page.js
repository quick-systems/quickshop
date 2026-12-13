"use client";

import { signIn, useSession } from "next-auth/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { legalFetch } from "@/lib/legal-client";
import { useToast } from "@/components/ToastContext";
import { Skeleton } from "@/components/Skeleton";
import BuyerInvoicesPanel from "@/components/dash/BuyerInvoicesPanel";
import PaymentMethodsPanel from "@/components/dash/PaymentMethodsPanel";
import SellerGuideLinks from "@/components/dash/SellerGuideLinks";
import { Badge, ErrorState, PageHeader, Panel, RedirectingNotice, StatCard, TrendPill, labelClass, pageClass, primaryButton, secondaryButton } from "@/components/dash/ui";
import { earnedByCurrency, readStripeStatus, stripeChecklist, stripeState, stripeStateView } from "@/lib/wallet-view";
import { periodChange } from "@/lib/analytics-view";
import { formatMoney } from "@/lib/currencies";
import { feePercentForUser, formatPercent, planName } from "@/lib/plans";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowUpRightFromSquare, faCircleCheck, faCircle, faRotate, faBagShopping, faPercent, faCoins } from "@fortawesome/free-solid-svg-icons";
import { faStripe } from "@fortawesome/free-brands-svg-icons";

const STATE_TEXT = {
    unconfigured: "Payments are not switched on for this quickshop instance yet. Nothing for you to do here.",
    disconnected: "Connect a Stripe account to start selling. You keep your own account and your own money, and quickshop never sees your card details or API keys.",
    incomplete: "Stripe still needs a few details before it can accept payments or pay you out.",
    review: "Your details are in and Stripe is reviewing them. This usually clears within a day, with nothing more for you to do. Test mode accounts can stay here until switched to live.",
    ready: "Payments from your shops go straight to your own Stripe account, and Stripe pays out to your bank on its normal schedule.",
};

function StripeSkeleton() {
    return (
        <div className="mt-6" aria-hidden="true">
            <Skeleton className="h-3.5 w-3/4" />
            <Skeleton className="mt-3 h-3.5 w-1/2" />
            <div className="mt-8 flex flex-wrap gap-3">
                <Skeleton className="h-10 w-40 rounded-xl" />
                <Skeleton className="h-10 w-36 rounded-xl" />
            </div>
        </div>
    );
}

export default function Wallet() {
    const { data: session, status } = useSession();
    const { toast } = useToast();

    const [stats, setStats] = useState(null);
    const [statsFailed, setStatsFailed] = useState(false);
    const [stripeStatus, setStripeStatus] = useState(null);
    const [stripeFailed, setStripeFailed] = useState(false);
    const [checking, setChecking] = useState(false);
    const [polling, setPolling] = useState(false);
    const [busy, setBusy] = useState(null);
    const inFlight = useRef(false);

    const loadStripeStatus = useCallback(async () => {
        if (inFlight.current) return;
        inFlight.current = true;
        setChecking(true);
        try {
            const res = await fetch("/api/stripe/status", { cache: "no-store" });
            const result = await readStripeStatus(res);
            if (result.failed) {
                setStripeFailed(true);
            } else {
                setStripeFailed(false);
                setStripeStatus(result.status);
            }
        } catch {
            setStripeFailed(true);
        } finally {
            inFlight.current = false;
            setChecking(false);
        }
    }, []);

    const loadStats = useCallback(async () => {
        setStatsFailed(false);
        try {
            const res = await fetch("/api/account/stats", { cache: "no-store" });
            const data = await res.json();
            if (!res.ok || data.error || !data.stats) throw new Error("stats");
            setStats(data);
        } catch {
            setStatsFailed(true);
        }
    }, []);

    useEffect(() => {
        if (status === "unauthenticated") {
            signIn("discord", { callbackUrl: "/app/wallet" });
            return;
        }
        if (status !== "authenticated" || !session?.user?.email) return;
        const timer = setTimeout(() => {
            loadStripeStatus();
            loadStats();
        }, 0);
        return () => clearTimeout(timer);
    }, [status, session?.user?.email, loadStripeStatus, loadStats]);

    useEffect(() => {
        if (status !== "authenticated") return;
        const onFocus = () => {
            if (document.visibilityState === "visible") loadStripeStatus();
        };
        window.addEventListener("focus", onFocus);
        document.addEventListener("visibilitychange", onFocus);
        return () => {
            window.removeEventListener("focus", onFocus);
            document.removeEventListener("visibilitychange", onFocus);
        };
    }, [status, loadStripeStatus]);

    useEffect(() => {
        if (status !== "authenticated") return;
        const params = new URLSearchParams(window.location.search);
        if (params.get("stripe") !== "return") return;

        const start = setTimeout(() => setPolling(true), 0);
        let tries = 0;
        const timer = setInterval(() => {
            tries += 1;
            loadStripeStatus();
            if (tries >= 5) {
                clearInterval(timer);
                setPolling(false);
            }
        }, 1500);
        return () => {
            clearTimeout(start);
            clearInterval(timer);
            setPolling(false);
        };
    }, [status, loadStripeStatus]);

    const openStripe = async (endpoint, failureTitle) => {
        if (busy) return;
        setBusy(endpoint);
        try {
            const res = await legalFetch(endpoint, { method: "POST" });
            const data = await res.json();
            if (data.url) {
                window.location.href = data.url;
                return;
            }
            toast(failureTitle, data.error || data.message || "Something went wrong. Please try again.", { type: "error" });
        } catch {
            toast(failureTitle, "Something went wrong. Please try again.", { type: "error" });
        }
        setBusy(null);
    };

    if (status !== "authenticated") return <RedirectingNotice status={status} />;

    const state = stripeState(stripeStatus, { failed: stripeFailed && !stripeStatus });
    const view = stripeStateView(state);
    const checklist = stripeChecklist(stripeStatus);
    const plan = stats ? stats.plan ?? (stats.account_type === "premium" ? "PRO" : "BASIC") : null;
    const feePercent = stripeStatus?.feePercent ?? stats?.fee_percent ?? (plan ? feePercentForUser(plan) : null);
    const earned = earnedByCurrency(stats?.stats);
    const last30 = stats?.last30;
    const last30Change = last30?.currency ? periodChange(last30.revenue, last30.previousRevenue ?? null) : null;
    const rejected = String(stripeStatus?.disabledReason || "").startsWith("rejected");

    return (
        <main className={pageClass}>
            <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
                <PageHeader
                    eyebrow="WALLET"
                    title="Get paid"
                    description="Your earnings and the Stripe account that receives them."
                />

                <Panel
                    aria-labelledby="stripe-title"
                    tone={state === "ready" ? "accent" : "default"}
                    className="qs-rise mt-4"
                >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0">
                            <p className={labelClass}>STRIPE ACCOUNT</p>
                            <h2 id="stripe-title" className="mt-3 flex items-center gap-3 text-xl font-bold text-white">
                                <FontAwesomeIcon icon={faStripe} className="text-3xl" aria-hidden="true" />
                                {view.title}
                            </h2>
                        </div>
                        <div className="flex items-center gap-2">
                            {(checking || polling) && stripeStatus && (
                                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white/35" aria-live="polite">
                                    <FontAwesomeIcon icon={faRotate} className="animate-spin text-[10px] motion-reduce:animate-none" aria-hidden="true" />
                                    Updating
                                </span>
                            )}
                            {view.badge && state !== "loading" && <Badge tone={view.tone}>{view.badge}</Badge>}
                        </div>
                    </div>

                    {state === "loading" ? (
                        <StripeSkeleton />
                    ) : state === "error" ? (
                        <div className="mt-6">
                            <ErrorState
                                title="Stripe status could not be checked"
                                text="Your account, payments and payouts are not affected. We could not reach Stripe just now."
                                onRetry={loadStripeStatus}
                                retrying={checking}
                            />
                        </div>
                    ) : (
                        <div className="qs-fade">
                            <p className="mt-6 max-w-2xl text-sm font-medium leading-relaxed text-white/55">
                                {rejected && state === "incomplete"
                                    ? "Stripe has closed this account for payments. Open your Stripe dashboard to see the reason and what you can do."
                                    : STATE_TEXT[state]}
                            </p>

                            {state === "disconnected" && (
                                <ol className="mt-6 grid gap-2 sm:grid-cols-3" aria-label="What connecting involves">
                                    {[
                                        "Open Stripe, then sign in or create an account.",
                                        "Add your business and bank details on Stripe.",
                                        "Come back here. Stripe usually finishes its review within a day.",
                                    ].map((text, index) => (
                                        <li key={index} style={{ "--i": index + 1 }} className="qs-rise flex gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3">
                                            <span className="mt-px font-mono text-xs text-purple-400" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                                            <span className="text-xs font-medium leading-5 text-white/55">{text}</span>
                                        </li>
                                    ))}
                                </ol>
                            )}

                            {checklist.length > 0 && (
                                <ul className="mt-6 grid gap-2 sm:grid-cols-3" aria-label="Stripe setup steps">
                                    {checklist.map((item, index) => (
                                        <li
                                            key={item.key}
                                            style={{ "--i": index + 1 }}
                                            className={`qs-rise flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors duration-300 ${
                                                item.done ? "border-emerald-500/25 bg-emerald-500/5 text-emerald-200" : "border-white/10 bg-white/5 text-white/50"
                                            }`}
                                        >
                                            <FontAwesomeIcon icon={item.done ? faCircleCheck : faCircle} className={item.done ? "qs-mark text-emerald-400" : "text-[8px] text-white/25"} aria-hidden="true" />
                                            {item.label}
                                            <span className="sr-only">{item.done ? "done" : "not done yet"}</span>
                                        </li>
                                    ))}
                                </ul>
                            )}

                            {state === "incomplete" && stripeStatus?.requirementsCount > 0 && (
                                <p className="mt-4 text-xs font-medium text-amber-300/80">
                                    Stripe still needs {stripeStatus.requirementsCount} item{stripeStatus.requirementsCount === 1 ? "" : "s"} from you.
                                </p>
                            )}

                            {state === "ready" && (stripeStatus?.country || stripeStatus?.defaultCurrency) && (
                                <p className="mt-4 font-mono text-[11px] text-white/30">
                                    {[stripeStatus.country, stripeStatus.defaultCurrency ? `payouts in ${String(stripeStatus.defaultCurrency).toUpperCase()}` : null].filter(Boolean).join(" · ")}
                                </p>
                            )}

                            {state !== "unconfigured" && (
                                <div className="mt-8 flex flex-wrap gap-3">
                                    {(state === "disconnected" || state === "incomplete") && (
                                        <button
                                            type="button"
                                            onClick={() => openStripe("/api/stripe/connect", "Could not open Stripe")}
                                            disabled={Boolean(busy)}
                                            className={`${primaryButton} qs-press px-6 py-2.5`}
                                        >
                                            {busy === "/api/stripe/connect" && <span className="loader-sm" aria-hidden="true" />}
                                            {state === "incomplete" ? "Finish Stripe setup" : "Connect Stripe"}
                                        </button>
                                    )}
                                    {stripeStatus?.connected && (
                                        <button
                                            type="button"
                                            onClick={() => openStripe("/api/stripe/dashboard", "Could not open your dashboard")}
                                            disabled={Boolean(busy)}
                                            className={`${secondaryButton} qs-press px-6 py-2.5`}
                                        >
                                            {busy === "/api/stripe/dashboard" ? <span className="loader-sm" aria-hidden="true" /> : <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-xs" aria-hidden="true" />}
                                            Stripe dashboard
                                        </button>
                                    )}
                                </div>
                            )}
                            {stripeFailed && stripeStatus && (
                                <p className="mt-4 text-xs font-medium text-amber-300/80" role="status">
                                    The last refresh failed, so this may be out of date.
                                </p>
                            )}
                        </div>
                    )}
                </Panel>

                {stripeStatus?.connected && <PaymentMethodsPanel />}

                {stripeStatus?.connected && <BuyerInvoicesPanel key={String(Boolean(stripeStatus.buyerInvoices))} enabled={stripeStatus.buyerInvoices} />}

                {statsFailed ? (
                    <ErrorState title="Earnings could not be loaded" text="Check your connection and try again." onRetry={loadStats} />
                ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <StatCard
                            index={1}
                            label="EARNED"
                            icon={faCoins}
                            value={
                                !stats ? (
                                    <Skeleton className="h-7 w-28" />
                                ) : earned.length === 0 ? (
                                    formatMoney(0, last30?.currency || "PLN")
                                ) : (
                                    <span className="flex flex-col gap-1">
                                        {earned.map((line) => (
                                            <span key={line.currency}>{formatMoney(line.amount, line.currency)}</span>
                                        ))}
                                    </span>
                                )
                            }
                            hint={earned.length > 1 ? "All time, per currency" : "All time, across your shops"}
                        />
                        <StatCard
                            index={2}
                            label="LAST 30 DAYS"
                            icon={faBagShopping}
                            value={!stats ? <Skeleton className="h-7 w-24" /> : formatMoney(last30?.revenue ?? 0, last30?.currency || "PLN")}
                            hint={stats ? `${last30?.orders ?? 0} paid order${last30?.orders === 1 ? "" : "s"}${last30?.otherCurrencies?.length ? `, plus sales in ${last30.otherCurrencies.map((c) => c.currency).join(", ")}` : ""}` : null}
                        >
                            {last30Change && (
                                <div className="mt-2 flex flex-wrap items-center gap-2">
                                    <TrendPill change={last30Change} context="compared with the 30 days before" />
                                    <span className="text-[11px] font-medium text-white/30" aria-hidden="true">vs the 30 days before</span>
                                </div>
                            )}
                        </StatCard>
                        <StatCard
                            index={3}
                            label="PLATFORM FEE"
                            icon={faPercent}
                            value={feePercent == null ? <Skeleton className="h-7 w-14" /> : formatPercent(feePercent)}
                            hint={
                                plan && feePercent != null && Number(feePercent) !== feePercentForUser(plan)
                                    ? "A custom rate for your account, plus Stripe's fees"
                                    : Number(feePercent) === 0
                                      ? `${plan ? `${planName(plan)} plan, only` : "Only"} Stripe's fees apply`
                                      : `Per sale on ${plan ? planName(plan) : "your plan"}, plus Stripe's fees`
                            }
                        />
                    </div>
                )}

                <Panel title="How your money moves" className="qs-rise" style={{ "--i": 4 }}>
                    <ol className="mt-6 flex flex-col gap-4">
                        {[
                            "A player pays in your shop. The payment is created directly on your Stripe account.",
                            `Stripe takes its processing fee${feePercent ? ` and quickshop takes ${formatPercent(feePercent)}` : ""}. The rest stays in your balance.`,
                            "Stripe pays your balance out to your bank account automatically. No payout requests, no waiting on us.",
                        ].map((text, index) => (
                            <li key={index} className="flex gap-4">
                                <span className="mt-0.5 font-mono text-xs text-purple-400" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                                <p className="text-sm font-medium text-white/55">{text}</p>
                            </li>
                        ))}
                    </ol>
                </Panel>

                <SellerGuideLinks index={5} />
            </div>
        </main>
    );
}
