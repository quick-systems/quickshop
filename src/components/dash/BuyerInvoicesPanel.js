"use client";

import { useState } from "react";
import { useToast } from "@/components/ToastContext";
import { Panel, Switch } from "@/components/dash/ui";
import { useT } from "@/components/i18n/I18nProvider";

export default function BuyerInvoicesPanel({ enabled, onSaved, index = 2 }) {
    const { toast } = useToast();
    const t = useT();
    const [on, setOn] = useState(Boolean(enabled));
    const [saving, setSaving] = useState(false);

    const toggle = async (next) => {
        if (saving) return;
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
                data.buyerInvoices ? t("Invoices on") : t("Invoices off"),
                data.buyerInvoices ? t("New checkouts make a Stripe invoice for the buyer.") : t("New checkouts no longer make invoices."),
                { type: "success" }
            );
        } catch (error) {
            setOn(!next);
            toast(t("Could not save"), error?.message && error.message !== "save" ? t.api(error.message) : t("Please try again."), { type: "error" });
        }
        setSaving(false);
    };

    return (
        <Panel
            label={t("INVOICES FOR BUYERS")}
            title={t("Stripe invoices")}
            description={t("Off by default. Buyers always get a receipt email.")}
            className="qs-rise"
            style={{ "--i": index }}
        >
            <div className="mt-6 flex items-start justify-between gap-4 rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
                <div className="min-w-0">
                    <p id="buyer-invoices-label" className="text-sm font-bold text-white">{t("Make an invoice for every payment")}</p>
                    <p id="buyer-invoices-help" className="mt-1 max-w-xl text-xs font-medium leading-5 text-white/45">
                        {t("Stripe issues a paid invoice PDF from your own account, numbered and branded by your Stripe invoice settings, and links it in the receipt. Checkout then asks for a billing address and lets buyers add a business name and VAT ID. Refunds get a credit note. Stripe charges a fee per invoice, and the setting covers quickshop and quickpay sales on this Stripe account.")}
                    </p>
                </div>
                <Switch
                    checked={on}
                    onChange={toggle}
                    disabled={saving}
                    aria-labelledby="buyer-invoices-label"
                    aria-describedby="buyer-invoices-help"
                />
            </div>
        </Panel>
    );
}
