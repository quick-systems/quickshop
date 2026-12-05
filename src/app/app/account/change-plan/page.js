'use client';

import { useSession, signIn } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";
import { legalFetch } from "@/lib/legal-client";
import { useToast } from "@/components/ToastContext";
import ConfirmDialog from "@/components/ConfirmDialog";
import Spotlight from "@/components/Spotlight";
import { Skeleton } from "@/components/Skeleton";
import { Badge, ErrorState, PageHeader, RedirectingNotice, pageClass, primaryButton, secondaryButton } from "@/components/dash/ui";
import { planCards } from "@/lib/plan-view";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheck, faXmark, faGem } from "@fortawesome/free-solid-svg-icons";

const PLANS = planCards();
const PRO = PLANS.find((plan) => plan.key === "premium");

function PlanSkeleton() {
    return (
        <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8" aria-hidden="true">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="mt-6 h-10 w-32" />
            <div className="mt-8 flex flex-col gap-3">
                {Array.from({ length: 6 }).map((_, index) => (
                    <Skeleton key={index} className="h-3.5 w-48 max-w-full" />
                ))}
            </div>
            <Skeleton className="mt-10 h-11 w-full rounded-xl" />
        </div>
    );
}

export default function ChangePlan() {
    const { data: session, status } = useSession();
    const { toast } = useToast();
    const [accountType, setAccountType] = useState(null);
    const [failed, setFailed] = useState(false);
    const [busy, setBusy] = useState(false);
    const [confirm, setConfirm] = useState(null);

    useEffect(() => {
        if (status === "unauthenticated") signIn("discord", { callbackUrl: window.location.href });
    }, [status]);

    const load = useCallback(() => {
        setFailed(false);
        return fetch("/api/account/stats", { cache: "no-store" })
            .then((res) => res.json())
            .then((data) => {
                if (data.error || !data.account_type) throw new Error("stats");
                setAccountType(data.account_type);
            })
            .catch(() => setFailed(true));
    }, []);

    useEffect(() => {
        if (status !== "authenticated" || !session?.user?.email) return;
        const timer = setTimeout(load, 0);
        return () => clearTimeout(timer);
    }, [status, session?.user?.email, load]);

    useEffect(() => {
        const url = new URL(window.location.href);
        if (url.searchParams.get("pro") !== "1") return;
        toast("Checkout complete", "Your Pro plan will activate after payment is confirmed.", { type: "success" });
        url.searchParams.delete("pro");
        window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    }, [toast]);

    const goStripe = async (endpoint, failTitle) => {
        if (busy) return;
        setBusy(true);
        try {
            const returnTo = `${window.location.pathname}${window.location.search}`;
            const res = await legalFetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ return_to: returnTo }),
            });
            const data = await res.json();
            if (data.url) {
                window.location.assign(data.url);
                return;
            }
            toast(failTitle, data.message || "Please try again.", { type: "error" });
        } catch {
            toast(failTitle, "Please try again.", { type: "error" });
        }
        setBusy(false);
        setConfirm(null);
    };

    const runConfirm = () => {
        if (confirm === "premium") goStripe("/api/subscription/checkout", "Could not start checkout");
        else if (confirm === "basic") goStripe("/api/subscription/portal", "Could not open billing");
    };

    if (status !== "authenticated") return <RedirectingNotice status={status} />;

    const isPro = accountType === "premium";

    return (
        <main className={pageClass}>
            <div className="mx-auto w-full max-w-4xl">
                <PageHeader
                    back={{ href: "/app/account", label: "Account" }}
                    eyebrow="PLAN"
                    title={accountType ? `You are on ${isPro ? "Pro" : "Basic"}` : "Your plan"}
                    description="Pro removes the platform fee on every sale and unlocks the longer sales history and exclusive themes."
                />

                {failed ? (
                    <div className="mt-8">
                        <ErrorState title="Your plan could not be loaded" text="Check your connection and try again." onRetry={load} />
                    </div>
                ) : (
                    <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-2">
                        {!accountType
                            ? [0, 1].map((index) => <PlanSkeleton key={index} />)
                            : PLANS.map((plan, index) => {
                                  const current = plan.key === accountType;
                                  return (
                                      <Spotlight
                                          key={plan.key}
                                          style={{ "--i": index }}
                                          className={`qs-rise flex flex-col rounded-2xl border bg-[#0d0d0f] p-6 transition-colors duration-200 sm:p-8 ${
                                              current ? "border-purple-500/50" : plan.key === "premium" ? "border-purple-500/25" : "border-white/10"
                                          }`}
                                      >
                                          <div className="flex items-center justify-between gap-3">
                                              <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                                                  {plan.key === "premium" && <FontAwesomeIcon icon={faGem} className="text-sm text-purple-400" aria-hidden="true" />}
                                                  {plan.name}
                                              </h2>
                                              {current && <Badge tone="pro">Current plan</Badge>}
                                          </div>

                                          <div className="mt-6 flex items-baseline gap-2">
                                              <div className="text-4xl font-black tabular-nums text-white">{plan.price}</div>
                                              <div className="text-sm font-medium text-white/40">{plan.period}</div>
                                          </div>

                                          <ul className="mt-8 flex flex-col gap-3">
                                              {plan.features.map((feature) => (
                                                  <li key={feature.label} className={`flex items-center gap-3 text-sm font-medium ${feature.on ? "text-white/80" : "text-white/30"}`}>
                                                      <FontAwesomeIcon icon={feature.on ? faCheck : faXmark} className={`w-3 text-xs ${feature.on ? "text-purple-400" : "text-white/25"}`} aria-hidden="true" />
                                                      <span>
                                                          {feature.label}
                                                          {!feature.on && <span className="sr-only"> (not included)</span>}
                                                      </span>
                                                  </li>
                                              ))}
                                          </ul>

                                          <div className="mt-auto pt-10">
                                              {current ? (
                                                  <p className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-center text-sm font-bold text-white/40">Your current plan</p>
                                              ) : (
                                                  <button
                                                      type="button"
                                                      onClick={() => setConfirm(plan.key)}
                                                      disabled={busy}
                                                      className={`${plan.key === "premium" ? primaryButton : secondaryButton} w-full py-3`}
                                                  >
                                                      {plan.key === "premium" ? `Upgrade to Pro for ${plan.price} a month` : "Switch to Basic"}
                                                  </button>
                                              )}
                                          </div>
                                      </Spotlight>
                                  );
                              })}
                    </div>
                )}
            </div>

            <ConfirmDialog
                open={confirm === "premium"}
                title="Upgrade to Pro?"
                confirmLabel="Continue to checkout"
                cancelLabel="Not now"
                busy={busy}
                onConfirm={runConfirm}
                onCancel={() => setConfirm(null)}
            >
                Pro costs <b className="text-white">{PRO.price} per month</b> and renews every month until you cancel. You pay on a secure Stripe checkout page, and your plan switches to Pro once the payment is confirmed.
            </ConfirmDialog>

            <ConfirmDialog
                open={confirm === "basic"}
                title="Switch to Basic?"
                confirmLabel="Open billing"
                cancelLabel="Stay on Pro"
                danger
                busy={busy}
                onConfirm={runConfirm}
                onCancel={() => setConfirm(null)}
            >
                You cancel the subscription on the Stripe billing page. Pro stays active until the end of the period you already paid for, then the platform fee applies to new sales and Pro only themes and the longer sales history lock.
            </ConfirmDialog>
        </main>
    );
}
