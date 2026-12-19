"use client";

import { useToast } from "@/components/ToastContext";
import { secondaryButton } from "@/components/dash/ui";
import { grantNotice, redundantSubscription } from "@/lib/plans";
import { currentPath, stripeFailure, useStripeRedirect } from "@/lib/stripe-redirect";

/** The one notice about a granted plan. cancelAt is undefined while the subscription is still being checked. */
export default function GrantNotice({ status, cancelAt, className = "" }) {
    const { toast } = useToast();
    const { busy, open } = useStripeRedirect((result) => toast("Could not open Stripe", stripeFailure(result), { type: "error" }));
    const redundant = Boolean(status) && redundantSubscription(status);
    if (!status || (redundant && cancelAt === undefined)) return null;
    const text = grantNotice({ ...status, cancelAt: cancelAt ?? null });
    if (!text) return null;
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
                    {busy ? "Opening..." : "Cancel subscription"}
                </button>
            )}
        </div>
    );
}
