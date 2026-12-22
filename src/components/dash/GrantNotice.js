"use client";

import { useToast } from "@/components/ToastContext";
import { secondaryButton } from "@/components/dash/ui";
import { useT } from "@/components/i18n/I18nProvider";
import { grantNotice, planName, planOf, redundantSubscription } from "@/lib/plans";
import { currentPath, stripeFailure, useStripeRedirect } from "@/lib/stripe-redirect";

/** grantNotice() in the dashboard's language: the same cases, word for word in English. */
function grantText(t, { subscribed, grant, granted, cancelAt }) {
    const name = planName(grant.plan);
    const date = (value) => t.date(value, { dateStyle: "long", timeZone: "UTC" });
    const until = grant.until ? date(grant.until) : null;
    if (!granted) {
        return until
            ? t("{name} is also granted to your account until {date}, so you keep it if the subscription ends.", { name, date: until })
            : t("{name} is also granted to your account, so you keep it if the subscription ends.", { name });
    }
    const base = until ? t("{name} is granted to your account until {date}.", { name, date: until }) : t("{name} is granted to your account with no end date.", { name });
    const paid = planOf(subscribed);
    if (paid === "BASIC") return base;
    const plan = planName(paid);
    let more;
    if (redundantSubscription({ subscribed, grant })) {
        more = cancelAt
            ? t("Your {plan} subscription ends on {date} and is not billed again.", { plan, date: date(cancelAt) })
            : t("Your {plan} subscription is still billed every month, although the grant already covers it. Cancel it to stop paying.", { plan });
    } else {
        more = paid === planOf(grant.plan) ? t("Your {plan} subscription keeps it after the grant ends.", { plan }) : t("You also pay for {plan}, which applies again when the grant ends.", { plan });
    }
    return `${base} ${more}`;
}

/** The one notice about a granted plan. cancelAt is undefined while the subscription is still being checked. */
export default function GrantNotice({ status, cancelAt, className = "" }) {
    const t = useT();
    const { toast } = useToast();
    const { busy, open } = useStripeRedirect((result) => toast(t("Could not open Stripe"), t.api(stripeFailure(result)), { type: "error" }));
    const redundant = Boolean(status) && redundantSubscription(status);
    if (!status || (redundant && cancelAt === undefined)) return null;
    if (!grantNotice({ ...status, cancelAt: cancelAt ?? null })) return null;
    const text = grantText(t, { ...status, cancelAt: cancelAt ?? null });
    const action = redundant && !cancelAt;

    return (
        <div
            role={action ? "status" : undefined}
            className={`qs-fade flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
                action ? "border-amber-500/30 bg-amber-500/10" : "border-white/[0.08] bg-white/5"
            } ${className}`}
        >
            <p className={`min-w-0 text-sm font-medium ${action ? "text-amber-200" : "text-white/70"}`}>{text}</p>
            {action && (
                <button
                    type="button"
                    onClick={() => open("cancel", "/api/subscription/cancel", { return_to: currentPath() })}
                    disabled={Boolean(busy)}
                    className={`${secondaryButton} shrink-0`}
                >
                    {busy && <span className="loader-sm" aria-hidden="true" />}
                    {busy ? t("Opening...") : t("Cancel subscription")}
                </button>
            )}
        </div>
    );
}
