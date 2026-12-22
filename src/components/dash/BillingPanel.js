"use client";

import { faArrowUpRightFromSquare, faFileInvoice, faFilePdf, faPen } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/ToastContext";
import { Skeleton } from "@/components/Skeleton";
import { Badge, EmptyState, ErrorState, Panel, iconButton, labelClass, secondaryButton } from "@/components/dash/ui";
import { formatMoney } from "@/lib/currencies";
import { currentPath, stripeFailure, useStripeRedirect } from "@/lib/stripe-redirect";
import { msg } from "@/lib/msg";
import { useT } from "@/components/i18n/I18nProvider";

const TONE = { paid: "success", open: "warning", void: "muted", uncollectible: "danger" };
// The API's status labels, keyed by Stripe status so the Polish text fits an invoice.
const STATUS = { paid: msg("invoice::Paid"), open: msg("invoice::Due"), void: msg("invoice::Void"), uncollectible: msg("invoice::Unpaid") };

function DocumentLinks({ name, pdf, url }) {
    const t = useT();
    return (
        <>
            {pdf && (
                <a href={pdf} className={iconButton} aria-label={t("Download {name} as PDF", { name })} title="PDF">
                    <FontAwesomeIcon icon={faFilePdf} />
                </a>
            )}
            {url && (
                <a href={url} target="_blank" rel="noopener noreferrer" className={iconButton} aria-label={t("Open {name} on Stripe", { name })} title={t("Open")}>
                    <FontAwesomeIcon icon={faArrowUpRightFromSquare} />
                </a>
            )}
        </>
    );
}

function DocumentRow({ index, title, badge, number, date, amount, links }) {
    return (
        <li
            style={{ "--i": Math.min(index, 8) }}
            className="qs-rise qs-row flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
            <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-white">
                    <span className="min-w-0 break-words">{title}</span>
                    {badge}
                </p>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium">
                    {number && <span className="font-mono text-white/30">{number}</span>}
                    <span className="text-white/45">{date}</span>
                </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
                <span className="mr-1 text-sm font-semibold tabular-nums text-white">{amount}</span>
                {links}
            </div>
        </li>
    );
}

export default function BillingPanel({ index = 1 }) {
    const { toast } = useToast();
    const t = useT();
    const day = (ms) => t.date(ms, { dateStyle: "medium" });
    const [data, setData] = useState(null);
    const [failed, setFailed] = useState(false);
    const { busy, open } = useStripeRedirect((result) => toast(t("Could not open billing"), t.api(stripeFailure(result, ""), "Please try again."), { type: "error" }));

    const load = useCallback(() => {
        setFailed(false);
        return fetch("/api/subscription/invoices", { cache: "no-store" })
            .then((res) => res.json())
            .then((body) => {
                if (body.error || !Array.isArray(body.invoices)) throw new Error("invoices");
                setData(body);
            })
            .catch(() => setFailed(true));
    }, []);

    useEffect(() => {
        const timer = setTimeout(load, 0);
        return () => clearTimeout(timer);
    }, [load]);

    const openDetails = () => open("portal", "/api/subscription/portal", { return_to: currentPath() });

    const all = data?.invoices ?? [];
    const invoices = all.filter((invoice) => invoice.kind !== "platform_fees");
    const feeDocuments = all.filter((invoice) => invoice.kind === "platform_fees");
    const creditNotes = data?.creditNotes ?? [];

    const invoiceRow = (invoice, i, badge) => (
        <DocumentRow
            key={invoice.id}
            index={i}
            title={invoice.description || t("Invoice")}
            badge={badge}
            number={invoice.number}
            date={day(invoice.created)}
            amount={formatMoney(invoice.total, invoice.currency)}
            links={<DocumentLinks name={t("invoice {number}", { number: invoice.number || invoice.id })} pdf={invoice.pdf} url={invoice.url} />}
        />
    );

    return (
        <Panel
            label={t("BILLING")}
            title={t("Invoices")}
            description={t("Invoices for your plan, a monthly document for the platform fees you paid, and credit notes for refunds, issued by Stripe. Company name and tax ID are optional: without them, documents show your name and address only.")}
            className="qs-rise"
            style={{ "--i": index }}
            actions={
                data?.customer && (
                    <button type="button" onClick={openDetails} disabled={Boolean(busy)} className={secondaryButton}>
                        {busy ? <span className="loader-sm" aria-hidden="true" /> : <FontAwesomeIcon icon={faPen} className="text-xs" aria-hidden="true" />}
                        {busy ? t("Opening...") : t("Billing details")}
                    </button>
                )
            }
        >
            <div className="mt-5">
                {failed ? (
                    <ErrorState title={t("Invoices could not be loaded")} text={t("Check your connection and try again.")} onRetry={load} />
                ) : !data ? (
                    <div className="grid gap-2" aria-hidden="true">
                        <Skeleton className="h-[74px] w-full rounded-xl" />
                        <Skeleton className="h-[74px] w-full rounded-xl" />
                    </div>
                ) : all.length === 0 && creditNotes.length === 0 ? (
                    <EmptyState icon={faFileInvoice} title={t("No invoices yet")} text={t("Plan payments and the monthly platform fee documents show up here, each with a PDF for your records.")} />
                ) : (
                    <div className="flex flex-col gap-5">
                        {invoices.length > 0 && (
                            <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.015]" aria-label={t("Plan invoices")}>
                                {invoices.map((invoice, i) => invoiceRow(invoice, i, <Badge tone={TONE[invoice.status] ?? "free"}>{STATUS[invoice.status] ? t(STATUS[invoice.status]) : invoice.statusLabel}</Badge>))}
                            </ul>
                        )}
                        {feeDocuments.length > 0 && (
                            <div>
                                <p className={labelClass}>{t("PLATFORM FEES")}</p>
                                <ul className="mt-3 divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.015]" aria-label={t("Platform fee documents")}>
                                    {feeDocuments.map((invoice, i) =>
                                        invoiceRow(
                                            invoice,
                                            invoices.length + i,
                                            <>
                                                <Badge tone="free">{t("Fees")}</Badge>
                                                <Badge tone={TONE[invoice.status] ?? "free"}>{STATUS[invoice.status] ? t(STATUS[invoice.status]) : invoice.statusLabel}</Badge>
                                            </>
                                        )
                                    )}
                                </ul>
                            </div>
                        )}
                        {creditNotes.length > 0 && (
                            <div>
                                <p className={labelClass}>{t("CREDIT NOTES")}</p>
                                <ul className="mt-3 divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.015]" aria-label={t("Credit notes")}>
                                    {creditNotes.map((note, i) => (
                                        <DocumentRow
                                            key={note.id}
                                            index={all.length + i}
                                            title={note.invoice ? t("Credit note for {invoice}", { invoice: note.invoice }) : t("Credit note")}
                                            badge={<Badge tone="info">{t("Refund")}</Badge>}
                                            number={note.number}
                                            date={day(note.created)}
                                            amount={`-${formatMoney(note.total, note.currency)}`}
                                            links={<DocumentLinks name={t("credit note {number}", { number: note.number || note.id })} pdf={note.pdf} />}
                                        />
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </Panel>
    );
}
