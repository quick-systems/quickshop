'use client';

import { useSession, signIn } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";
import { legalFetch } from "@/lib/legal-client";
import { useToast } from "@/components/ToastContext";
import ConfirmDialog from "@/components/ConfirmDialog";
import { Skeleton } from "@/components/Skeleton";
import { Badge, ErrorState, PageHeader, RedirectingNotice, pageClass, primaryButton, secondaryButton } from "@/components/dash/ui";
import PlanCurrencySwitch, { usePlanCurrency } from "@/components/PlanCurrencySwitch";
import { planCards } from "@/lib/plan-view";
import { formatPercent, formatPlanDate, grantCovers, grantNotice, isPaidPlan, planCatalog, planCurrency, planFromKey, planName } from "@/lib/plans";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheck, faXmark, faGem } from "@fortawesome/free-solid-svg-icons";

const CATALOG = planCatalog();

function PlanSkeleton() {
    return (
        <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8" aria-hidden="true">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="mt-6 h-10 w-32" />
            <div className="mt-8 flex flex-col gap-3">
                {Array.from({ length: 8 }).map((_, index) => (
                    <Skeleton key={index} className="h-3.5 w-48 max-w-full" />
                ))}
            </div>
            <Skeleton className="mt-10 h-11 w-full rounded-xl" />
        </div>
    );
}

function confirmCopy(action, plan, current, grant) {
    if (action === "checkout") {
        return {
            title: `Upgrade to ${plan.name}?`,
            label: "Continue to checkout",
            body: (
                <>
                    {plan.name} costs <b className="text-white">{plan.price} per month</b> and renews every month until you cancel. You pay on a secure Stripe checkout page, and your plan switches to {plan.name} once the payment is confirmed. Company name and tax ID are optional there; as a private person you leave them empty.
                </>
            ),
        };
    }
    if (action === "change") {
        const limit = CATALOG[plan.id].maxShops;
        return {
            title: `Switch to ${plan.name}?`,
            label: "Review on Stripe",
            body: (
                <>
                    {plan.name} costs <b className="text-white">{plan.price} per month</b>. Stripe shows the prorated amount for the rest of this billing period before you confirm, and your plan changes once you do.
                    {limit != null && ` ${plan.name} includes up to ${limit} shops: the ones you have stay open, but you cannot add more above that.`}
                </>
            ),
        };
    }
    return {
        title: "Switch to Free?",
        label: "Open billing",
        body: (
            <>
                You cancel the subscription on the Stripe billing page. {planName(current)} stays active until the end of the period you already paid for.{" "}
                {grant
                    ? `After that, your granted ${planName(grant.plan)} plan applies${grant.until ? ` until ${formatPlanDate(grant.until)}` : ""}.`
                    : `After that, new sales pay the ${formatPercent(CATALOG.BASIC.feePercent)} platform fee, Pro themes, custom domains and the longer sales history lock, and you cannot add shops above ${CATALOG.BASIC.maxShops}.`}
            </>
        ),
    };
}

export default function ChangePlan() {
    const { data: session, status } = useSession();
    const { toast } = useToast();
    const [plan, setPlan] = useState(null);
    const [subscribed, setSubscribed] = useState(null);
    const [grant, setGrant] = useState(null);
    const [billing, setBilling] = useState(null);
    const [failed, setFailed] = useState(false);
    const [busy, setBusy] = useState(false);
    const [confirm, setConfirm] = useState(null);
    const [chosenCurrency, setCurrency] = usePlanCurrency();

    useEffect(() => {
        if (status === "unauthenticated") signIn("discord", { callbackUrl: window.location.href });
    }, [status]);

    const load = useCallback(() => {
        setFailed(false);
        fetch("/api/subscription/status", { cache: "no-store" })
            .then((res) => res.json())
            .then((data) => {
                if (!data.error) setBilling({ currency: planCurrency(data.currency), cancelAt: data.cancelAt ?? null });
            })
            .catch(() => {});
        return fetch("/api/account/stats", { cache: "no-store" })
            .then((res) => res.json())
            .then((data) => {
                if (data.error || !data.account_type) throw new Error("stats");
                const current = data.plan ?? (data.account_type === "premium" ? "PRO" : "BASIC");
                setPlan(current);
                setSubscribed(data.subscription_plan ?? current);
                setGrant(data.grant ?? null);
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
        const checkout = planFromKey(url.searchParams.get("checkout"));
        const switched = planFromKey(url.searchParams.get("switched"));
        if (!checkout && !switched) return;
        if (checkout) toast("Checkout complete", `Your ${planName(checkout)} plan will activate after payment is confirmed.`, { type: "success" });
        else toast("Plan switched", `Your account moves to ${planName(switched)} as soon as Stripe confirms the change.`, { type: "success" });
        url.searchParams.delete("checkout");
        url.searchParams.delete("switched");
        window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    }, [toast]);

    const goStripe = async (endpoint, body, failTitle) => {
        if (busy) return;
        setBusy(true);
        try {
            const returnTo = `${window.location.pathname}${window.location.search}`;
            const res = await legalFetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...body, return_to: returnTo }),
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

    const paid = subscribed ? isPaidPlan(subscribed) : false;
    const granted = Boolean(grant) && plan !== subscribed;
    const grantLine = plan ? grantNotice({ subscribed, grant, granted }) : null;
    const lockedCurrency = paid ? billing?.currency ?? null : null;
    const currency = lockedCurrency ?? chosenCurrency;
    const cards = planCards(currency, CATALOG);
    const target = confirm ? cards.find((card) => card.id === confirm.plan) : null;

    const runConfirm = () => {
        if (!confirm || !target) return;
        if (confirm.action === "checkout") goStripe("/api/subscription/checkout", { plan: target.key, currency }, "Could not start checkout");
        else if (confirm.action === "change") goStripe("/api/subscription/change", { plan: target.key }, "Could not switch plans");
        else goStripe("/api/subscription/portal", {}, "Could not open billing");
    };

    const choose = (card) => {
        if (card.id === "BASIC") setConfirm({ action: "cancel", plan: card.id });
        else setConfirm({ action: paid ? "change" : "checkout", plan: card.id });
    };

    if (status !== "authenticated") return <RedirectingNotice status={status} />;

    const copy = confirm && target ? confirmCopy(confirm.action, target, subscribed, grant) : null;

    return (
        <main className={pageClass}>
            <div className="mx-auto w-full max-w-6xl">
                <PageHeader
                    back={{ href: "/app/account", label: "Account" }}
                    eyebrow="PLAN"
                    title={plan ? `You are on ${planName(plan)}` : "Your plan"}
                    description={`Pro lowers the platform fee to ${formatPercent(CATALOG.PRO.feePercent)} and adds Pro themes, a custom domain and ${CATALOG.PRO.analyticsDays} days of sales history. Network removes the fee and the shop limit and keeps ${CATALOG.NETWORK.analyticsDays} days of history.`}
                    actions={
                        plan && (
                            <div className="flex flex-col items-start gap-2 sm:items-end">
                                <PlanCurrencySwitch value={currency} onChange={setCurrency} disabled={Boolean(lockedCurrency)} />
                                {lockedCurrency && <p className="text-xs font-medium text-white/40">Your subscription is billed in {lockedCurrency}.</p>}
                            </div>
                        )
                    }
                />

                {grantLine && <p className="qs-fade mt-6 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white/70">{grantLine}</p>}

                {billing?.cancelAt && paid && (
                    <p className="qs-fade mt-6 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm font-medium text-amber-200" role="status">
                        Your {planName(subscribed)} {granted ? "subscription" : "plan"} is set to cancel. It stays active until {new Date(billing.cancelAt).toLocaleDateString()}.
                    </p>
                )}

                {failed ? (
                    <div className="mt-8">
                        <ErrorState title="Your plan could not be loaded" text="Check your connection and try again." onRetry={load} />
                    </div>
                ) : (
                    <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-3">
                        {!plan
                            ? [0, 1, 2].map((index) => <PlanSkeleton key={index} />)
                            : cards.map((card, index) => {
                                  const current = card.id === plan;
                                  const highlight = card.id !== "BASIC";
                                  const included = !current && card.id !== "BASIC" && grantCovers(grant, card.id);
                                  const until = grant?.until ? formatPlanDate(grant.until) : null;
                                  const note = current
                                      ? granted
                                          ? until
                                              ? `Granted until ${until}`
                                              : "Granted, no end date"
                                          : "Your current plan"
                                      : paid && card.id === subscribed
                                        ? "Your subscription"
                                        : card.id === subscribed
                                          ? until
                                              ? `Applies after ${until}`
                                              : "Not in use while your grant lasts"
                                          : null;
                                  return (
                                      <div
                                          key={card.id}
                                          style={{ "--i": index }}
                                          className={`qs-rise flex flex-col rounded-2xl border bg-[#0d0d0f] p-6 transition-colors duration-200 sm:p-8 ${
                                              current ? "border-purple-500/50" : highlight ? "border-purple-500/25" : "border-white/10"
                                          }`}
                                      >
                                          <div className="flex items-center justify-between gap-3">
                                              <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                                                  {highlight && <FontAwesomeIcon icon={faGem} className="text-sm text-purple-400" aria-hidden="true" />}
                                                  {card.name}
                                              </h2>
                                              {current && <Badge tone="pro">{granted ? "Granted" : "Current plan"}</Badge>}
                                          </div>

                                          <div className="mt-6 flex flex-wrap items-baseline gap-x-2">
                                              <div className="text-4xl font-black tabular-nums text-white">{card.price}</div>
                                              <div className="text-sm font-medium text-white/40">{card.period}</div>
                                          </div>
                                          <p className="mt-3 text-sm font-medium text-white/50">{card.blurb}</p>

                                          <ul className="mt-8 flex flex-col gap-3">
                                              {card.features.map((feature) => (
                                                  <li key={feature.label} className={`flex items-center gap-3 text-sm font-medium ${feature.on ? "text-white/80" : "text-white/30"}`}>
                                                      <FontAwesomeIcon icon={feature.on ? faCheck : faXmark} className={`w-3 shrink-0 text-xs ${feature.on ? "text-purple-400" : "text-white/25"}`} aria-hidden="true" />
                                                      <span>
                                                          {feature.label}
                                                          {!feature.on && <span className="sr-only"> (not included)</span>}
                                                      </span>
                                                  </li>
                                              ))}
                                          </ul>

                                          <div className="mt-auto pt-10">
                                              {note && (
                                                  <p className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-center text-sm font-bold text-white/40">{note}</p>
                                              )}
                                              {card.id !== subscribed && (
                                                  <>
                                                      {included && <p className={`${note ? "mt-3" : ""} mb-3 text-center text-xs font-bold text-purple-300`}>Included in your grant</p>}
                                                      <button
                                                          type="button"
                                                          onClick={() => choose(card)}
                                                          disabled={busy}
                                                          className={`${card.id === "BASIC" || included || current ? secondaryButton : primaryButton} w-full py-3 ${note && !included ? "mt-3" : ""}`}
                                                      >
                                                          {card.id === "BASIC"
                                                              ? "Switch to Free"
                                                              : included || current
                                                                ? paid
                                                                    ? `Switch subscription to ${card.name}`
                                                                    : `Subscribe to ${card.name}`
                                                                : paid
                                                                  ? `Switch to ${card.name}`
                                                                  : `Upgrade to ${card.name}`}
                                                      </button>
                                                  </>
                                              )}
                                          </div>
                                      </div>
                                  );
                              })}
                    </div>
                )}

                {plan && (
                    <p className="mt-6 text-sm font-medium text-white/40">
                        Stripe&apos;s own processing fees apply on every plan. Invoices for your plan and the monthly platform fee documents are on your account page.
                    </p>
                )}
            </div>

            <ConfirmDialog
                open={Boolean(copy)}
                title={copy?.title ?? ""}
                confirmLabel={copy?.label}
                cancelLabel="Not now"
                danger={confirm?.action === "cancel"}
                busy={busy}
                onConfirm={runConfirm}
                onCancel={() => setConfirm(null)}
            >
                {copy?.body}
            </ConfirmDialog>
        </main>
    );
}
