"use client";

import { faArrowUpRightFromSquare, faFileInvoice, faFilePdf, faPen } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/ToastContext";
import { Skeleton } from "@/components/Skeleton";
import { Badge, EmptyState, ErrorState, Panel, iconButton, labelClass, secondaryButton } from "@/components/dash/ui";
import { formatMoney } from "@/lib/currencies";
import { currentPath, stripeFailure, useStripeRedirect } from "@/lib/stripe-redirect";

const TONE = { paid: "success", open: "warning", void: "muted", uncollectible: "danger" };

const day = (ms) => new Date(ms).toLocaleDateString("en-GB", { dateStyle: "medium" });

function DocumentLinks({ name, pdf, url }) {
    return (
        <>
            {pdf && (
                <a href={pdf} className={iconButton} aria-label={`Download ${name} as PDF`} title="PDF">
                    <FontAwesomeIcon icon={faFilePdf} />
                </a>
            )}
            {url && (
                <a href={url} target="_blank" rel="noopener noreferrer" className={iconButton} aria-label={`Open ${name} on Stripe`} title="Open">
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
    const [data, setData] = useState(null);
    const [failed, setFailed] = useState(false);
    const { busy, open } = useStripeRedirect((result) => toast("Could not open billing", stripeFailure(result), { type: "error" }));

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
            title={invoice.description || "Invoice"}
            badge={badge}
            number={invoice.number}
            date={day(invoice.created)}
            amount={formatMoney(invoice.total, invoice.currency)}
            links={<DocumentLinks name={`invoice ${invoice.number || invoice.id}`} pdf={invoice.pdf} url={invoice.url} />}
        />
    );

    return (
        <Panel
            label="BILLING"
            title="Invoices"
            description="Invoices for your plan, a monthly document for the platform fees you paid, and credit notes for refunds, issued by Stripe. Company name and tax ID are optional: without them, documents show your name and address only."
            className="qs-rise"
            style={{ "--i": index }}
            actions={
                data?.customer && (
                    <button type="button" onClick={openDetails} disabled={Boolean(busy)} className={secondaryButton}>
                        {busy ? <span className="loader-sm" aria-hidden="true" /> : <FontAwesomeIcon icon={faPen} className="text-xs" aria-hidden="true" />}
                        {busy ? "Opening..." : "Billing details"}
                    </button>
                )
            }
        >
            <div className="mt-5">
                {failed ? (
                    <ErrorState title="Invoices could not be loaded" text="Check your connection and try again." onRetry={load} />
                ) : !data ? (
                    <div className="grid gap-2" aria-hidden="true">
                        <Skeleton className="h-[74px] w-full rounded-xl" />
                        <Skeleton className="h-[74px] w-full rounded-xl" />
                    </div>
                ) : all.length === 0 && creditNotes.length === 0 ? (
                    <EmptyState icon={faFileInvoice} title="No invoices yet" text="Plan payments and the monthly platform fee documents show up here, each with a PDF for your records." />
                ) : (
                    <div className="flex flex-col gap-5">
                        {invoices.length > 0 && (
                            <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.015]" aria-label="Plan invoices">
                                {invoices.map((invoice, i) => invoiceRow(invoice, i, <Badge tone={TONE[invoice.status] ?? "free"}>{invoice.statusLabel}</Badge>))}
                            </ul>
                        )}
                        {feeDocuments.length > 0 && (
                            <div>
                                <p className={labelClass}>PLATFORM FEES</p>
                                <ul className="mt-3 divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.015]" aria-label="Platform fee documents">
                                    {feeDocuments.map((invoice, i) =>
                                        invoiceRow(
                                            invoice,
                                            invoices.length + i,
                                            <>
                                                <Badge tone="free">Fees</Badge>
                                                <Badge tone={TONE[invoice.status] ?? "free"}>{invoice.statusLabel}</Badge>
                                            </>
                                        )
                                    )}
                                </ul>
                            </div>
                        )}
                        {creditNotes.length > 0 && (
                            <div>
                                <p className={labelClass}>CREDIT NOTES</p>
                                <ul className="mt-3 divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.015]" aria-label="Credit notes">
                                    {creditNotes.map((note, i) => (
                                        <DocumentRow
                                            key={note.id}
                                            index={all.length + i}
                                            title={note.invoice ? `Credit note for ${note.invoice}` : "Credit note"}
                                            badge={<Badge tone="info">Refund</Badge>}
                                            number={note.number}
                                            date={day(note.created)}
                                            amount={`-${formatMoney(note.total, note.currency)}`}
                                            links={<DocumentLinks name={`credit note ${note.number || note.id}`} pdf={note.pdf} />}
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
