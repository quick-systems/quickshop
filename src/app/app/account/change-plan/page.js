'use client';

import { useSession, signIn } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/ToastContext";
import GrantNotice from "@/components/dash/GrantNotice";
import ConfirmDialog from "@/components/ConfirmDialog";
import { Skeleton } from "@/components/Skeleton";
import { Badge, ErrorState, PageHeader, RedirectingNotice, pageClass, primaryButton, secondaryButton } from "@/components/dash/ui";
import PlanCurrencySwitch, { usePlanCurrency } from "@/components/PlanCurrencySwitch";
import { planCards } from "@/lib/plan-view";
import { useT } from "@/components/i18n/I18nProvider";
import { msg } from "@/lib/msg";
import { PLAN_IDS, formatPercent, grantCovers, isPaidPlan, planCatalog, planCurrency, planFromKey, planName, planOf, planOffer, redundantSubscription } from "@/lib/plans";
import { currentPath, stripeFailure, useStripeRedirect } from "@/lib/stripe-redirect";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheck, faXmark, faGem } from "@fortawesome/free-solid-svg-icons";

const CATALOG = planCatalog();

const FAIL_TITLE = {
    "/api/subscription/checkout": msg("Could not start checkout"),
    "/api/subscription/change": msg("Could not switch plans"),
    "/api/subscription/cancel": msg("Could not open the cancellation"),
};

const planDate = (t, value) => t.date(value, { dateStyle: "long", timeZone: "UTC" });

function PlanSkeleton() {
    return (
        <div className="rounded-2xl border border-white/[0.08] qs-surface p-8" aria-hidden="true">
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

function confirmCopy(t, action, plan, current, grant) {
    const price = <b className="text-white">{t("{price} per month", { price: plan.price })}</b>;
    if (action === "checkout") {
        return {
            title: t("Upgrade to {plan}?", { plan: plan.name }),
            label: t("Continue to checkout"),
            body: (
                <>
                    {t("{plan} costs {price} and renews every month until you cancel. You pay on a secure Stripe checkout page, and your plan switches to {plan} once the payment is confirmed. Company name and tax ID are optional there; as a private person you leave them empty.", { plan: plan.name, price })}
                </>
            ),
        };
    }
    if (action === "change") {
        const smaller = PLAN_IDS.indexOf(plan.id) < PLAN_IDS.indexOf(planOf(current));
        return {
            title: t("Switch to {plan}?", { plan: plan.name }),
            label: t("Review on Stripe"),
            body: (
                <>
                    {t("{plan} costs {price}. Stripe shows the prorated amount for the rest of this billing period before you confirm, and your plan changes once you do.", { plan: plan.name, price })}
                    {smaller && (
                        <>
                            {" "}
                            {t("Nothing is deleted: stores, servers, products and team members above the {plan} limits keep working, you only cannot add more. Custom CSS stops applying, and Network features such as team roles and the API lock.", { plan: plan.name })}
                        </>
                    )}
                </>
            ),
        };
    }
    return {
        title: t("Switch to Free?"),
        label: t("Continue on Stripe"),
        body: (
            <>
                {t("You cancel the subscription on the Stripe billing page. {plan} stays active until the end of the period you already paid for.", { plan: planName(current) })}{" "}
                {grant
                    ? grant.until
                        ? t("After that, your granted {plan} plan applies until {date}.", { plan: planName(grant.plan), date: planDate(t, grant.until) })
                        : t("After that, your granted {plan} plan applies.", { plan: planName(grant.plan) })
                    : t("After that, nothing is deleted: your stores, servers, products and team members keep working, but you cannot add more beyond the Free limits of {shops} store, {servers} server per store and {products} visible products per store. New sales pay the {fee} platform fee and sales charts go back to {days} days. Premium themes, a custom domain and custom CSS stop applying, and scheduled sales you already set keep running.", {
                          fee: formatPercent(CATALOG.BASIC.feePercent),
                          shops: CATALOG.BASIC.limits.shops,
                          servers: CATALOG.BASIC.limits.serversPerShop,
                          products: CATALOG.BASIC.limits.activeProductsPerShop,
                          days: CATALOG.BASIC.analyticsDays,
                      })}
            </>
        ),
    };
}

export default function ChangePlan() {
    const t = useT();
    const { data: session, status } = useSession();
    const { toast } = useToast();
    const [plan, setPlan] = useState(null);
    const [subscribed, setSubscribed] = useState(null);
    const [grant, setGrant] = useState(null);
    const [granted, setGranted] = useState(false);
    const [billing, setBilling] = useState(undefined);
    const [failed, setFailed] = useState(false);
    const [confirm, setConfirm] = useState(null);
    const { busy, open } = useStripeRedirect((result, endpoint) => {
        toast(FAIL_TITLE[endpoint] ? t(FAIL_TITLE[endpoint]) : t("Could not open Stripe"), t.api(stripeFailure(result)), { type: "error" });
        setConfirm(null);
    });
    const [chosenCurrency, setCurrency] = usePlanCurrency();

    useEffect(() => {
        if (status === "unauthenticated") signIn("discord", { callbackUrl: window.location.href });
    }, [status]);

    const load = useCallback(() => {
        setFailed(false);
        fetch("/api/subscription/status", { cache: "no-store" })
            .then((res) => res.json())
            .then((data) => setBilling(data.error ? null : { currency: planCurrency(data.currency), cancelAt: data.cancelAt ?? null }))
            .catch(() => setBilling(null));
        return fetch("/api/account/stats", { cache: "no-store" })
            .then((res) => res.json())
            .then((data) => {
                if (data.error || !data.account_type) throw new Error("stats");
                const current = data.plan ?? (data.account_type === "premium" ? "PRO" : "BASIC");
                setPlan(current);
                setSubscribed(data.subscription_plan ?? current);
                setGrant(data.grant ?? null);
                setGranted(typeof data.granted === "boolean" ? data.granted : current !== (data.subscription_plan ?? current));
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
        const canceled = url.searchParams.get("canceled") === "1";
        if (!checkout && !switched && !canceled) return;
        if (checkout) toast(t("Checkout complete"), t("Your {plan} plan will activate after payment is confirmed.", { plan: planName(checkout) }), { type: "success" });
        else if (switched) toast(t("Plan switched"), t("Your account moves to {plan} as soon as Stripe confirms the change.", { plan: planName(switched) }), { type: "success" });
        else toast(t("Subscription canceled"), t("It ends with the period you already paid for and is not billed again."), { type: "success" });
        url.searchParams.delete("checkout");
        url.searchParams.delete("switched");
        url.searchParams.delete("canceled");
        window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    }, [toast, t]);

    const goStripe = (endpoint, body) => open(endpoint, endpoint, { ...body, return_to: currentPath() });

    const paid = subscribed ? isPaidPlan(subscribed) : false;
    const planView = plan ? { plan, subscribed, grant, granted } : null;
    const lockedCurrency = paid ? billing?.currency ?? null : null;
    const currency = lockedCurrency ?? chosenCurrency;
    const cards = planCards(currency, CATALOG);
    const target = confirm ? cards.find((card) => card.id === confirm.plan) : null;

    const runConfirm = () => {
        if (!confirm || !target) return;
        if (confirm.action === "checkout") goStripe("/api/subscription/checkout", { plan: target.key, currency });
        else if (confirm.action === "change") goStripe("/api/subscription/change", { plan: target.key });
        else goStripe("/api/subscription/cancel", {});
    };

    const choose = (card, action) => setConfirm({ action, plan: card.id });

    if (status !== "authenticated") return <RedirectingNotice status={status} />;

    const copy = confirm && target ? confirmCopy(t, confirm.action, target, subscribed, grant) : null;

    return (
        <main className={pageClass}>
            <div className="mx-auto w-full max-w-6xl">
                <PageHeader
                    back={{ href: "/app/account", label: t("Account") }}
                    eyebrow={t("PLAN")}
                    title={plan ? t("You are on {plan}", { plan: planName(plan) }) : t("Your plan")}
                    description={t("Pro lowers the platform fee to {fee} and adds up to {shops} stores, variants, scheduled sales, premium themes and a custom domain. Network removes the fee and the plan limits and adds team roles, the API and custom CSS. Paid plans renew monthly until you cancel.", {
                        fee: formatPercent(CATALOG.PRO.feePercent),
                        shops: CATALOG.PRO.limits.shops,
                    })}
                    actions={
                        plan && (
                            <div className="flex flex-col items-start gap-2 sm:items-end">
                                <PlanCurrencySwitch value={currency} onChange={setCurrency} disabled={Boolean(lockedCurrency)} />
                                {lockedCurrency && <p className="text-xs font-medium text-white/40">{t("Your subscription is billed in {currency}.", { currency: lockedCurrency })}</p>}
                            </div>
                        )
                    }
                />

                <GrantNotice status={planView} cancelAt={billing === undefined ? undefined : billing?.cancelAt ?? null} className="mt-6" />

                {billing?.cancelAt && paid && !redundantSubscription(planView) && (
                    <p className="qs-fade mt-6 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm font-medium text-amber-200" role="status">
                        {granted
                            ? t("Your {plan} subscription is set to cancel. It stays active until {date}.", { plan: planName(subscribed), date: planDate(t, billing.cancelAt) })
                            : t("Your {plan} plan is set to cancel. It stays active until {date}.", { plan: planName(subscribed), date: planDate(t, billing.cancelAt) })}
                    </p>
                )}

                {failed ? (
                    <div className="mt-8">
                        <ErrorState title={t("Your plan could not be loaded")} text={t("Check your connection and try again.")} onRetry={load} />
                    </div>
                ) : (
                    <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-3">
                        {!plan
                            ? [0, 1, 2].map((index) => <PlanSkeleton key={index} />)
                            : cards.map((card, index) => {
                                  const offer = planOffer(planView, card.id);
                                  const current = card.id === plan;
                                  const highlight = card.id !== "BASIC";
                                  const until = grant?.until ? planDate(t, grant.until) : null;
                                  const covered = offer !== "included" && card.id !== "BASIC" && grantCovers(grant, card.id);
                                  const note = current
                                      ? granted
                                          ? until
                                              ? t("Granted until {date}", { date: until })
                                              : t("Granted, no end date")
                                          : t("Your current plan")
                                      : offer === "included"
                                        ? t("Included in your grant")
                                        : offer === "subscribed"
                                          ? paid
                                              ? t("Your subscription")
                                              : until
                                                ? t("Applies after {date}", { date: until })
                                                : null
                                          : null;
                                  const action = offer === "cancel" || offer === "change" || offer === "checkout" ? offer : null;
                                  const label =
                                      offer === "cancel"
                                          ? t("Switch to Free")
                                          : offer === "change"
                                            ? covered
                                                ? t("Switch subscription to {plan}", { plan: card.name })
                                                : t("Switch to {plan}", { plan: card.name })
                                            : covered
                                              ? t("Subscribe to {plan}", { plan: card.name })
                                              : t("Upgrade to {plan}", { plan: card.name });
                                  return (
                                      <div
                                          key={card.id}
                                          style={{ "--i": index }}
                                          className={`qs-rise flex flex-col rounded-2xl border qs-surface p-6 transition-colors duration-200 sm:p-8 ${
                                              current ? "border-purple-500/50" : highlight ? "border-purple-500/25" : "border-white/[0.08]"
                                          }`}
                                      >
                                          <div className="flex items-center justify-between gap-3">
                                              <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                                                  {highlight && <FontAwesomeIcon icon={faGem} className="text-sm text-purple-400" aria-hidden="true" />}
                                                  {card.name}
                                              </h2>
                                              {current && <Badge tone="pro">{granted ? t("Granted") : t("Current plan")}</Badge>}
                                          </div>

                                          <div className="mt-6 flex flex-wrap items-baseline gap-x-2">
                                              <div className="text-4xl font-semibold tracking-[-0.02em] tabular-nums text-white">{card.price}</div>
                                              <div className="text-sm font-medium text-white/40">{t(card.period)}</div>
                                          </div>
                                          <p className="mt-3 text-sm font-medium text-white/50">{t(card.blurb)}</p>

                                          <ul className="mt-8 flex flex-col gap-3">
                                              {card.features.map((feature) => (
                                                  <li key={feature.label} className={`flex items-center gap-3 text-sm font-medium ${feature.on ? "text-white/80" : "text-white/30"}`}>
                                                      <FontAwesomeIcon icon={feature.on ? faCheck : faXmark} className={`w-3 shrink-0 text-xs ${feature.on ? "text-purple-400" : "text-white/25"}`} aria-hidden="true" />
                                                      <span>
                                                          {t.api(feature.label)}
                                                          {!feature.on && <span className="sr-only"> {t("(not included)")}</span>}
                                                      </span>
                                                  </li>
                                              ))}
                                          </ul>

                                          <div className="mt-auto pt-10">
                                              {note && (
                                                  <p className="rounded-xl border border-white/[0.08] bg-white/5 px-4 py-3 text-center text-sm font-bold text-white/40">{note}</p>
                                              )}
                                              {action && (
                                                  <>
                                                      {covered && until && !current && (
                                                          <p className={`${note ? "mt-3" : ""} mb-3 text-center text-xs font-bold text-purple-300`}>{t("Included in your grant until {date}", { date: until })}</p>
                                                      )}
                                                      <button
                                                          type="button"
                                                          onClick={() => choose(card, action)}
                                                          disabled={Boolean(busy)}
                                                          className={`${action === "cancel" || covered ? secondaryButton : primaryButton} w-full py-3 ${note && !(covered && !current) ? "mt-3" : ""}`}
                                                      >
                                                          {label}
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
                        {t("Stripe's own processing fees apply on every plan and are paid to Stripe. Invoices for your plan and the monthly platform fee documents are on your account page.")}
                    </p>
                )}
            </div>

            <ConfirmDialog
                open={Boolean(copy)}
                title={copy?.title ?? ""}
                confirmLabel={copy?.label}
                cancelLabel={t("Not now")}
                danger={confirm?.action === "cancel"}
                busy={Boolean(busy)}
                onConfirm={runConfirm}
                onCancel={() => setConfirm(null)}
            >
                {copy?.body}
            </ConfirmDialog>
        </main>
    );
}
