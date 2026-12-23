"use client";

import { signIn, useSession } from "next-auth/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { stripeFailure, useStripeRedirect } from "@/lib/stripe-redirect";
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
import { msg } from "@/lib/msg";
import { useT } from "@/components/i18n/I18nProvider";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowUpRightFromSquare, faCircleCheck, faCircle, faRotate, faBagShopping, faPercent, faCoins } from "@fortawesome/free-solid-svg-icons";
import { faStripe } from "@fortawesome/free-brands-svg-icons";

const STATE_TEXT = {
    unconfigured: msg("Payments are not switched on for this quickshop instance yet. Nothing for you to do here."),
    disconnected: msg("Connect a Stripe account to start selling. You keep your own account and your own money, and quickshop never sees your card details or API keys."),
    incomplete: msg("Stripe still needs a few details before it can accept payments or pay you out."),
    review: msg("Your details are in and Stripe is reviewing them. This usually clears within a day, with nothing more for you to do. Test mode accounts can stay here until switched to live."),
    ready: msg("Payments from your shops go straight to your own Stripe account, and Stripe pays out to your bank on its normal schedule."),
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
    const t = useT();

    const [stats, setStats] = useState(null);
    const [statsFailed, setStatsFailed] = useState(false);
    const [stripeStatus, setStripeStatus] = useState(null);
    const [stripeFailed, setStripeFailed] = useState(false);
    const [checking, setChecking] = useState(false);
    const [polling, setPolling] = useState(false);
    const { busy, open: openStripeUrl } = useStripeRedirect((result, endpoint) =>
        toast(endpoint === "/api/stripe/dashboard" ? t("Could not open your dashboard") : t("Could not open Stripe"), t.api(stripeFailure(result, ""), "Something went wrong. Please try again."), { type: "error" })
    );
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

    const openStripe = (endpoint) => openStripeUrl(endpoint, endpoint);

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
                    eyebrow={t("WALLET")}
                    title={t("Get paid")}
                    description={t("Your earnings and the Stripe account that receives them.")}
                />

                <Panel
                    aria-labelledby="stripe-title"
                    tone={state === "ready" ? "accent" : "default"}
                    className="qs-rise mt-4"
                >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0">
                            <p className={labelClass}>{t("STRIPE ACCOUNT")}</p>
                            <h2 id="stripe-title" className="mt-3 flex items-center gap-3 text-xl font-bold text-white">
                                <FontAwesomeIcon icon={faStripe} className="text-3xl" aria-hidden="true" />
                                {t(view.title)}
                            </h2>
                        </div>
                        <div className="flex items-center gap-2">
                            {(checking || polling) && stripeStatus && (
                                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white/35" aria-live="polite">
                                    <FontAwesomeIcon icon={faRotate} className="animate-spin text-[10px] motion-reduce:animate-none" aria-hidden="true" />
                                    {t("Updating")}
                                </span>
                            )}
                            {view.badge && state !== "loading" && <Badge tone={view.tone}>{t(view.badge)}</Badge>}
                        </div>
                    </div>

                    {state === "loading" ? (
                        <StripeSkeleton />
                    ) : state === "error" ? (
                        <div className="mt-6">
                            <ErrorState
                                title={t("Stripe status could not be checked")}
                                text={t("Your account, payments and payouts are not affected. We could not reach Stripe just now.")}
                                onRetry={loadStripeStatus}
                                retrying={checking}
                            />
                        </div>
                    ) : (
                        <div className="qs-fade">
                            <p className="mt-6 max-w-2xl text-sm font-medium leading-relaxed text-white/55">
                                {rejected && state === "incomplete"
                                    ? t("Stripe has closed this account for payments. Open your Stripe dashboard to see the reason and what you can do.")
                                    : STATE_TEXT[state] && t(STATE_TEXT[state])}
                            </p>

                            {state === "disconnected" && stripeStatus?.removed && (
                                <p role="status" className="mt-4 max-w-2xl rounded-xl border border-amber-400/30 bg-amber-400/[0.06] px-4 py-3 text-sm font-medium text-amber-100/80">
                                    {t("Your Stripe account was deleted or disconnected on Stripe, so your shops cannot take payments. Connect Stripe again to keep selling, or delete the shops you no longer need.")}
                                </p>
                            )}

                            {state === "disconnected" && (
                                <ol className="mt-6 grid gap-2 sm:grid-cols-3" aria-label={t("What connecting involves")}>
                                    {[
                                        t("Open Stripe, then sign in or create an account."),
                                        t("Add your business and bank details on Stripe."),
                                        t("Come back here. Stripe usually finishes its review within a day."),
                                    ].map((text, index) => (
                                        <li key={index} style={{ "--i": index + 1 }} className="qs-rise flex gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-3">
                                            <span className="mt-px font-mono text-xs text-purple-400" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                                            <span className="text-xs font-medium leading-5 text-white/55">{text}</span>
                                        </li>
                                    ))}
                                </ol>
                            )}

                            {checklist.length > 0 && (
                                <ul className="mt-6 grid gap-2 sm:grid-cols-3" aria-label={t("Stripe setup steps")}>
                                    {checklist.map((item, index) => (
                                        <li
                                            key={item.key}
                                            style={{ "--i": index + 1 }}
                                            className={`qs-rise flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors duration-300 ${
                                                item.done ? "border-emerald-500/25 bg-emerald-500/5 text-emerald-200" : "border-white/[0.08] bg-white/5 text-white/50"
                                            }`}
                                        >
                                            <FontAwesomeIcon icon={item.done ? faCircleCheck : faCircle} className={item.done ? "qs-mark text-emerald-400" : "text-[8px] text-white/25"} aria-hidden="true" />
                                            {t(item.label)}
                                            <span className="sr-only">{item.done ? t("done") : t("not done yet")}</span>
                                        </li>
                                    ))}
                                </ul>
                            )}

                            {state === "incomplete" && stripeStatus?.requirementsCount > 0 && (
                                <p className="mt-4 text-xs font-medium text-amber-300/80">
                                    {t.n(stripeStatus.requirementsCount, "Stripe still needs {count} item from you.", "Stripe still needs {count} items from you.")}
                                </p>
                            )}

                            {state === "ready" && (stripeStatus?.country || stripeStatus?.defaultCurrency) && (
                                <p className="mt-4 font-mono text-[11px] text-white/30">
                                    {[stripeStatus.country, stripeStatus.defaultCurrency ? t("payouts in {currency}", { currency: String(stripeStatus.defaultCurrency).toUpperCase() }) : null].filter(Boolean).join(" · ")}
                                </p>
                            )}

                            {state !== "unconfigured" && (
                                <div className="mt-8 flex flex-wrap gap-3">
                                    {(state === "disconnected" || state === "incomplete") && (
                                        <button
                                            type="button"
                                            onClick={() => openStripe("/api/stripe/connect")}
                                            disabled={Boolean(busy)}
                                            className={`${primaryButton} qs-press px-6 py-2.5`}
                                        >
                                            {busy === "/api/stripe/connect" && <span className="loader-sm" aria-hidden="true" />}
                                            {state === "incomplete" ? t("Finish Stripe setup") : t("Connect Stripe")}
                                        </button>
                                    )}
                                    {stripeStatus?.connected && (
                                        <button
                                            type="button"
                                            onClick={() => openStripe("/api/stripe/dashboard")}
                                            disabled={Boolean(busy)}
                                            className={`${secondaryButton} qs-press px-6 py-2.5`}
                                        >
                                            {busy === "/api/stripe/dashboard" ? <span className="loader-sm" aria-hidden="true" /> : <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-xs" aria-hidden="true" />}
                                            {t("Stripe dashboard")}
                                        </button>
                                    )}
                                </div>
                            )}
                            {stripeFailed && stripeStatus && (
                                <p className="mt-4 text-xs font-medium text-amber-300/80" role="status">
                                    {t("The last refresh failed, so this may be out of date.")}
                                </p>
                            )}
                        </div>
                    )}
                </Panel>

                {stripeStatus?.connected && <PaymentMethodsPanel />}

                {stripeStatus?.connected && <BuyerInvoicesPanel key={String(Boolean(stripeStatus.buyerInvoices))} enabled={stripeStatus.buyerInvoices} />}

                {statsFailed ? (
                    <ErrorState title={t("Earnings could not be loaded")} text={t("Check your connection and try again.")} onRetry={loadStats} />
                ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <StatCard
                            index={1}
                            label={t("EARNED")}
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
                            hint={earned.length > 1 ? t("All time, per currency") : t("All time, across your shops")}
                        />
                        <StatCard
                            index={2}
                            label={t("LAST 30 DAYS")}
                            icon={faBagShopping}
                            value={!stats ? <Skeleton className="h-7 w-24" /> : formatMoney(last30?.revenue ?? 0, last30?.currency || "PLN")}
                            hint={
                                stats
                                    ? last30?.otherCurrencies?.length
                                        ? t.n(last30?.orders ?? 0, "{count} paid order, plus sales in {currencies}", "{count} paid orders, plus sales in {currencies}", { currencies: last30.otherCurrencies.map((c) => c.currency).join(", ") })
                                        : t.n(last30?.orders ?? 0, "{count} paid order", "{count} paid orders")
                                    : null
                            }
                        >
                            {last30Change && (
                                <div className="mt-2 flex flex-wrap items-center gap-2">
                                    <TrendPill change={last30Change.percent === null || last30Change.percent === 0 ? { ...last30Change, label: t(last30Change.label) } : last30Change} context={t("compared with the 30 days before")} />
                                    <span className="text-[11px] font-medium text-white/30" aria-hidden="true">{t("vs the {days} days before", { days: 30 })}</span>
                                </div>
                            )}
                        </StatCard>
                        <StatCard
                            index={3}
                            label={t("PLATFORM FEE")}
                            icon={faPercent}
                            value={feePercent == null ? <Skeleton className="h-7 w-14" /> : formatPercent(feePercent)}
                            hint={
                                plan && feePercent != null && Number(feePercent) !== feePercentForUser(plan)
                                    ? t("A custom rate for your account, plus Stripe's fees")
                                    : Number(feePercent) === 0
                                      ? plan ? t("{plan} plan, only Stripe's fees apply", { plan: planName(plan) }) : t("Only Stripe's fees apply")
                                      : plan ? t("Per sale on {plan}, plus Stripe's fees", { plan: planName(plan) }) : t("Per sale on your plan, plus Stripe's fees")
                            }
                        />
                    </div>
                )}

                <Panel title={t("How your money moves")} className="qs-rise" style={{ "--i": 4 }}>
                    <ol className="mt-6 flex flex-col gap-4">
                        {[
                            t("A player pays in your shop. The payment is created directly on your Stripe account."),
                            feePercent
                                ? t("Stripe takes its processing fee and quickshop takes {fee}. The rest stays in your balance.", { fee: formatPercent(feePercent) })
                                : t("Stripe takes its processing fee. The rest stays in your balance."),
                            t("Stripe pays your balance out to your bank account automatically. No payout requests, no waiting on us."),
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
