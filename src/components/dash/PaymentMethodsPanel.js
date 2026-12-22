"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowUpRightFromSquare, faCircleCheck, faClock } from "@fortawesome/free-solid-svg-icons";
import { Skeleton } from "@/components/Skeleton";
import { ErrorState, Panel, secondaryButton, textLink } from "@/components/dash/ui";
import { STRIPE_PAYMENT_METHODS_URL } from "@/lib/payment-methods";
import { useT } from "@/components/i18n/I18nProvider";

const chip = "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-bold";

function MethodChip({ method, waiting }) {
    const t = useT();
    return (
        <li
            className={`${chip} ${waiting ? "border-amber-500/30 bg-amber-500/10 text-amber-200" : "border-emerald-500/25 bg-emerald-500/[0.07] text-emerald-100"}`}
            title={method.currencies ? t("Only for shops in {currencies}", { currencies: method.currencies.join(` ${t("list::or")} `) }) : undefined}
        >
            <FontAwesomeIcon icon={waiting ? faClock : faCircleCheck} className={`text-[10px] ${waiting ? "text-amber-300" : "text-emerald-400"}`} aria-hidden="true" />
            {t.api(method.label)}
            {method.currencies && <span className="font-mono text-[10px] font-medium opacity-60">{method.currencies.join("/")}</span>}
        </li>
    );
}

export default function PaymentMethodsPanel({ index = 2 }) {
    const t = useT();
    const [state, setState] = useState({ loading: true, failed: false, data: null });

    const load = useCallback(async () => {
        setState((current) => ({ ...current, loading: true, failed: false }));
        try {
            const res = await fetch("/api/stripe/payment-methods", { cache: "no-store" });
            const data = await res.json();
            if (!res.ok || data.error) throw new Error("methods");
            setState({ loading: false, failed: false, data });
        } catch {
            setState({ loading: false, failed: true, data: null });
        }
    }, []);

    useEffect(() => {
        const timer = setTimeout(load, 0);
        return () => clearTimeout(timer);
    }, [load]);

    const methods = state.data?.methods;
    const manageUrl = state.data?.manageUrl || STRIPE_PAYMENT_METHODS_URL;

    return (
        <Panel
            label={t("PAYMENT METHODS")}
            title={t("How players can pay")}
            description={t("Checkout shows the methods switched on in your Stripe account that fit the buyer's country, your shop's currency and the amount.")}
            className="qs-rise"
            style={{ "--i": index }}
            aria-busy={state.loading}
        >
            {state.loading && !state.data ? (
                <div className="mt-6 flex flex-wrap gap-2" aria-hidden="true">
                    {["w-20", "w-24", "w-28", "w-16"].map((width) => (
                        <Skeleton key={width} className={`h-8 rounded-full ${width}`} />
                    ))}
                </div>
            ) : state.failed ? (
                <div className="mt-6">
                    <ErrorState title={t("Payment methods could not be checked")} text={t("Your checkout is not affected. We could not reach Stripe just now.")} onRetry={load} retrying={state.loading} />
                </div>
            ) : !methods ? (
                <p className="mt-6 text-sm font-medium text-white/45">
                    {t("Stripe has not set up payment methods for this account yet. Open your Stripe Dashboard to check them.")}
                </p>
            ) : (
                <div className="qs-fade">
                    <p className="mt-6 text-xs font-bold text-white/60">{t("methods::Active")}</p>
                    {methods.active.length ? (
                        <ul className="mt-2.5 flex flex-wrap gap-2" aria-label={t("Active payment methods")}>
                            {methods.active.map((method) => <MethodChip key={method.type} method={method} />)}
                        </ul>
                    ) : (
                        <p className="mt-2 text-sm font-medium text-white/45">{t("None yet. Stripe activates methods once your account is verified.")}</p>
                    )}
                    {methods.waiting.length > 0 && (
                        <>
                            <p className="mt-5 text-xs font-bold text-white/60">{t("Switched on, waiting for Stripe")}</p>
                            <ul className="mt-2.5 flex flex-wrap gap-2" aria-label={t("Payment methods waiting for Stripe")}>
                                {methods.waiting.map((method) => <MethodChip key={method.type} method={method} waiting />)}
                            </ul>
                            <p className="mt-2 text-xs font-medium leading-5 text-white/40">{t("Stripe may need more details from you before these work. Your Stripe Dashboard says what is missing.")}</p>
                        </>
                    )}
                    {methods.off > 0 && (
                        <p className="mt-5 text-xs font-medium text-white/40">
                            {t.n(methods.off, "{count} more method is available to switch on for your country.", "{count} more methods are available to switch on for your country.")}
                        </p>
                    )}
                </div>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
                <a href={manageUrl} target="_blank" rel="noopener noreferrer" className={`${secondaryButton} qs-press`}>
                    <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-xs" aria-hidden="true" />
                    {t("Turn on more in Stripe")}
                </a>
                <Link href="/docs#payment-methods" className={textLink}>{t("Which methods work")}</Link>
            </div>
        </Panel>
    );
}
