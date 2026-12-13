"use client";

import { useState } from "react";
import { useToast } from "@/components/ToastContext";
import { Panel } from "@/components/dash/ui";

export default function BuyerInvoicesPanel({ enabled, onSaved, index = 2 }) {
    const { toast } = useToast();
    const [on, setOn] = useState(Boolean(enabled));
    const [saving, setSaving] = useState(false);

    const toggle = async () => {
        if (saving) return;
        const next = !on;
        setSaving(true);
        setOn(next);
        try {
            const res = await fetch("/api/stripe/buyer-invoices", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ enabled: next }),
            });
            const data = await res.json();
            if (data.error || typeof data.buyerInvoices !== "boolean") throw new Error(data.message || "save");
            setOn(data.buyerInvoices);
            onSaved?.(data.buyerInvoices);
            toast(
                data.buyerInvoices ? "Invoices on" : "Invoices off",
                data.buyerInvoices ? "New checkouts make a Stripe invoice for the buyer." : "New checkouts no longer make invoices.",
                { type: "success" }
            );
        } catch (error) {
            setOn(!next);
            toast("Could not save", error?.message && error.message !== "save" ? error.message : "Please try again.", { type: "error" });
        }
        setSaving(false);
    };

    return (
        <Panel
            label="INVOICES FOR BUYERS"
            title="Stripe invoices"
            description="Off by default. Buyers always get a receipt email."
            className="qs-rise"
            style={{ "--i": index }}
        >
            <div className="mt-6 flex items-start justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.03] p-4">
                <div className="min-w-0">
                    <p id="buyer-invoices-label" className="text-sm font-bold text-white">Make an invoice for every payment</p>
                    <p id="buyer-invoices-help" className="mt-1 max-w-xl text-xs font-medium leading-5 text-white/45">
                        Stripe issues a paid invoice PDF from your own account, numbered and branded by your Stripe invoice settings, and links it in the receipt. Checkout then asks for a billing address and lets buyers add a business name and VAT ID. Refunds get a credit note. Stripe charges a fee per invoice, and the setting covers quickshop and quickpay sales on this Stripe account.
                    </p>
                </div>
                <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    aria-labelledby="buyer-invoices-label"
                    aria-describedby="buyer-invoices-help"
                    disabled={saving}
                    onClick={toggle}
                    className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full border outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-purple-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d0d0f] disabled:cursor-wait ${
                        on ? "border-purple-500/60 bg-purple" : "border-white/10 bg-white/5"
                    }`}
                >
                    <span
                        className={`absolute left-1 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-white shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none ${on ? "translate-x-5" : "translate-x-0"}`}
                    />
                </button>
            </div>
        </Panel>
    );
}
