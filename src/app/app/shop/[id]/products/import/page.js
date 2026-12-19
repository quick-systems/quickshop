"use client";

import { signIn, useSession } from "next-auth/react";
import { useParams } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faArrowRight, faBox, faCircleInfo, faLock, faPen, faTriangleExclamation } from "@fortawesome/free-solid-svg-icons";
import { Badge, FieldError, PageHeader, Panel, RedirectingNotice, Switch, focusRing, inputBase, labelClass, pageClass, primaryButton, secondaryButton, smallButton, textLink } from "@/components/dash/ui";
import { ChoiceMark, StepProgress, SuccessMark } from "@/components/dash/flow";
import { IMPORT_SOURCES, IMPORT_SOURCE_IDS, MAX_IMPORT_PACKAGES } from "@/lib/catalog-import-sources";
import { formatMoney } from "@/lib/currencies";

const STEPS = [
    { id: "source", label: "Connect" },
    { id: "review", label: "Choose" },
    { id: "done", label: "Finish" },
];

const choice = (active) =>
    `qs-press relative flex w-full cursor-pointer items-center gap-4 rounded-xl border p-4 text-left ${focusRing} ${
        active
            ? "border-purple-500/60 bg-purple-500/[0.08] text-white"
            : "border-white/[0.08] bg-white/[0.03] text-white/70 hover:border-white/20 hover:bg-white/[0.05] hover:text-white"
    }`;

async function postJson(url, body) {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    let data = null;
    try {
        data = await res.json();
    } catch {
        data = null;
    }
    if (!res.ok || !data || data.error) {
        const message = res.status === 429 && data?.message?.startsWith("Too many")
            ? "Too many imports in a short time. Wait a few minutes and try again."
            : data?.message || "Something went wrong. Try again in a minute.";
        throw new Error(message);
    }
    return data;
}

function defaultSelection(packages) {
    return new Set(packages.filter((item) => !item.blocked && !item.exists).slice(0, MAX_IMPORT_PACKAGES).map((item) => item.ref));
}

function PackageRow({ item, checked, onToggle, disabledByLimit }) {
    const id = useId();
    const disabled = Boolean(item.blocked) || (disabledByLimit && !checked);
    return (
        <li className={`flex gap-3 rounded-xl border p-3 transition-colors duration-200 sm:gap-4 sm:p-4 ${checked ? "border-purple-500/40 bg-purple-500/[0.05]" : "border-white/[0.08] bg-white/[0.02]"}`}>
            <input id={id} type="checkbox" className="mt-1" checked={checked} disabled={disabled} onChange={() => onToggle(item.ref)} aria-describedby={`${id}-meta`} />
            <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/[0.08] bg-white/[0.03]" aria-hidden="true">
                {item.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-contain p-1" />
                ) : (
                    <FontAwesomeIcon icon={faBox} className="text-sm text-white/15" />
                )}
            </span>
            <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <label htmlFor={id} className={`min-w-0 break-words text-sm font-bold ${disabled ? "text-white/45" : "cursor-pointer text-white"}`}>
                        {item.name || "Unnamed package"}
                    </label>
                    {item.price !== null && item.price !== undefined && (
                        <span className="shrink-0 text-sm font-semibold tracking-[-0.02em] tabular-nums text-white/80">{formatMoney(item.price, item.currency || "")}</span>
                    )}
                </span>
                {item.description && <span className="mt-1 line-clamp-2 block whitespace-pre-line break-words text-xs font-medium leading-5 text-white/40">{item.description}</span>}
                <span id={`${id}-meta`} className="mt-2 flex flex-wrap gap-1.5">
                    {item.blocked && <Badge tone="danger">Not imported</Badge>}
                    {item.exists && !item.blocked && <Badge tone="info">Already in shop</Badge>}
                    {item.maxPerOrder === 1 && <Badge tone="muted">1 per order</Badge>}
                    {item.issues.length > 0 && <Badge tone="warning">{item.issues.length} to check</Badge>}
                </span>
                {item.blocked && <span className="mt-2 block text-xs font-medium leading-5 text-red-300/80">{item.blocked}</span>}
                {!item.blocked && item.issues.length > 0 && (
                    <ul className="mt-2 flex flex-col gap-1">
                        {item.issues.map((issue) => (
                            <li key={issue} className="flex gap-2 text-xs font-medium leading-5 text-amber-200/70">
                                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-amber-300/70" aria-hidden="true" />
                                {issue}
                            </li>
                        ))}
                    </ul>
                )}
            </span>
        </li>
    );
}

export default function ImportProducts() {
    const { status } = useSession();
    const { id } = useParams();
    const keyId = useId();
    const headingRef = useRef(null);

    const [step, setStep] = useState(0);
    const [source, setSource] = useState("tebex");
    const [key, setKey] = useState("");
    const [keyError, setKeyError] = useState(null);
    const [attempt, setAttempt] = useState(0);
    const [busy, setBusy] = useState(false);
    const [preview, setPreview] = useState(null);
    const [selected, setSelected] = useState(() => new Set());
    const [withCategories, setWithCategories] = useState(true);
    const [importError, setImportError] = useState(null);
    const [result, setResult] = useState(null);

    useEffect(() => {
        if (status === "unauthenticated") signIn("discord", { callbackUrl: window.location.href });
    }, [status]);

    useEffect(() => {
        headingRef.current?.focus({ preventScroll: true });
    }, [step]);

    const meta = IMPORT_SOURCES[source];
    const groups = useMemo(() => {
        if (!preview) return [];
        const byCategory = new Map();
        for (const item of preview.packages) {
            const groupKey = item.categoryRef ?? "";
            if (!byCategory.has(groupKey)) byCategory.set(groupKey, { name: item.categoryName || "No category", items: [] });
            byCategory.get(groupKey).items.push(item);
        }
        return [...byCategory.entries()];
    }, [preview]);
    const importable = preview ? preview.packages.filter((item) => !item.blocked) : [];
    const blockedCount = preview ? preview.packages.length - importable.length : 0;
    const atLimit = selected.size >= MAX_IMPORT_PACKAGES;
    const newCategories = preview
        ? preview.categories.filter((category) => !category.exists && preview.packages.some((item) => item.categoryRef === category.ref && selected.has(item.ref))).length
        : 0;

    const loadPreview = async (event) => {
        event.preventDefault();
        if (busy) return;
        const trimmed = key.trim();
        if (!trimmed) {
            setKeyError(`Paste your ${meta.label} ${meta.keyLabel.toLowerCase()}.`);
            setAttempt((n) => n + 1);
            return;
        }
        setBusy(true);
        setKeyError(null);
        try {
            const data = await postJson(`/api/shops/${id}/import/preview`, { source, key: trimmed });
            setPreview(data.preview);
            setSelected(defaultSelection(data.preview.packages));
            setStep(1);
        } catch (error) {
            setKeyError(error.message);
            setAttempt((n) => n + 1);
        } finally {
            setBusy(false);
        }
    };

    const runImport = async () => {
        if (busy || selected.size === 0) return;
        setBusy(true);
        setImportError(null);
        try {
            const data = await postJson(`/api/shops/${id}/import`, { source, key: key.trim(), packages: [...selected], categories: withCategories });
            setResult(data.result);
            setKey("");
            setStep(2);
        } catch (error) {
            setImportError(error.message);
        } finally {
            setBusy(false);
        }
    };

    const toggle = (ref) => {
        setSelected((current) => {
            const next = new Set(current);
            if (next.has(ref)) next.delete(ref);
            else if (next.size < MAX_IMPORT_PACKAGES) next.add(ref);
            return next;
        });
    };
    const selectAll = () => setSelected(new Set(importable.slice(0, MAX_IMPORT_PACKAGES).map((item) => item.ref)));
    const selectNone = () => setSelected(new Set());

    const restart = () => {
        setPreview(null);
        setResult(null);
        setSelected(new Set());
        setImportError(null);
        setKey("");
        setStep(0);
    };

    if (status !== "authenticated") return <RedirectingNotice status={status} />;

    return (
        <main className={pageClass}>
            <div className="mx-auto w-full max-w-3xl">
                <PageHeader
                    back={{ href: `/app/shop/${id}/products`, label: "Products" }}
                    eyebrow="IMPORT"
                    title="Bring your packages over"
                    description="Copy categories and packages from Tebex or CraftingStore into this shop. They arrive hidden, so nothing goes on sale until you have checked them."
                />

                <div className="mt-8">
                    <StepProgress steps={STEPS} current={step} label="Import steps" />
                    <p className="sr-only" aria-live="polite">{`Step ${step + 1} of ${STEPS.length}: ${STEPS[step].label}`}</p>
                </div>

                {step === 0 && (
                    <Panel className="qs-rise mt-4">
                        <form onSubmit={loadPreview} noValidate>
                            <h2 ref={headingRef} tabIndex={-1} className="text-lg font-bold text-white outline-none">Where are your packages now?</h2>
                            <div className="mt-5 grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="Import from">
                                {IMPORT_SOURCE_IDS.map((sourceId) => {
                                    const active = source === sourceId;
                                    return (
                                        <button
                                            key={sourceId}
                                            type="button"
                                            role="radio"
                                            aria-checked={active}
                                            onClick={() => {
                                                setSource(sourceId);
                                                setKeyError(null);
                                            }}
                                            className={choice(active)}
                                        >
                                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/5 font-mono text-xs font-bold text-white/70" aria-hidden="true">
                                                {IMPORT_SOURCES[sourceId].mark}
                                            </span>
                                            <span className="min-w-0 flex-1">
                                                <span className="block font-bold">{IMPORT_SOURCES[sourceId].label}</span>
                                                <span className="block text-xs font-medium text-white/45">Categories, prices, descriptions and images</span>
                                            </span>
                                            <ChoiceMark on={active} />
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="mt-8">
                                <label htmlFor={keyId} className="text-sm font-bold text-white">{meta.keyLabel}</label>
                                <input
                                    id={keyId}
                                    type="password"
                                    autoComplete="off"
                                    spellCheck={false}
                                    value={key}
                                    maxLength={200}
                                    placeholder={meta.keyPlaceholder}
                                    onChange={(event) => {
                                        setKey(event.target.value);
                                        if (keyError) setKeyError(null);
                                    }}
                                    aria-invalid={Boolean(keyError)}
                                    aria-describedby={`${keyId}-help${keyError ? ` ${keyId}-error` : ""}`}
                                    className={`mt-3 ${inputBase} py-3 font-mono ${keyError ? "border-red-500/50" : ""}`}
                                />
                                <p id={`${keyId}-help`} className="mt-2 text-xs font-medium leading-5 text-white/35">{meta.keyHelp}</p>
                                <FieldError key={attempt} id={`${keyId}-error`}>{keyError}</FieldError>
                            </div>

                            <p className="mt-6 flex gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-3 text-xs font-medium leading-5 text-white/50">
                                <FontAwesomeIcon icon={faLock} className="mt-1 shrink-0 text-[10px] text-purple-400" aria-hidden="true" />
                                quickshop uses this key only to read your catalog for this import. It is never stored or logged, and quickshop changes nothing on {meta.label}.
                            </p>

                            <div className="mt-8 flex flex-wrap items-center gap-3">
                                <button type="submit" disabled={busy} className={`${primaryButton} qs-press px-5 py-2.5`}>
                                    {busy && <span className="loader-sm" aria-hidden="true" />}
                                    {busy ? "Reading your catalog..." : "Load packages"}
                                </button>
                                <Link href="/docs#import" className={textLink}>How importing works</Link>
                            </div>
                        </form>
                    </Panel>
                )}

                {step === 1 && preview && (
                    <div className="qs-fade mt-4 flex flex-col gap-4">
                        <Panel>
                            <h2 ref={headingRef} tabIndex={-1} className="text-lg font-bold text-white outline-none">
                                {preview.packages.length} package{preview.packages.length === 1 ? "" : "s"} found{preview.store.name ? ` in ${preview.store.name}` : ""}
                            </h2>
                            <p className="mt-1.5 text-sm font-medium text-white/45">
                                {importable.length} can be imported{blockedCount ? `, ${blockedCount} cannot` : ""}. Up to {MAX_IMPORT_PACKAGES} at a time.
                            </p>
                            {preview.notes.length > 0 && (
                                <ul className="mt-5 flex flex-col gap-2">
                                    {preview.notes.map((note) => (
                                        <li key={note} className="flex gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-3.5 py-3 text-xs font-medium leading-5 text-amber-100/80">
                                            <FontAwesomeIcon icon={faTriangleExclamation} className="mt-1 shrink-0 text-[10px] text-amber-300" aria-hidden="true" />
                                            {note}
                                        </li>
                                    ))}
                                </ul>
                            )}
                            {preview.categories.length > 0 && (
                                <div className="mt-6 flex items-start justify-between gap-4 border-t border-white/5 pt-6">
                                    <div className="min-w-0">
                                        <p id="categories-label" className="text-sm font-bold text-white">Create server modes from categories</p>
                                        <p className="mt-1 text-xs font-medium leading-5 text-white/40">
                                            Groups the products on your store like on {IMPORT_SOURCES[preview.source].label}. The modes get no internal address, so any server delivers them. Modes with the same name are reused.
                                        </p>
                                    </div>
                                    <Switch checked={withCategories} onChange={setWithCategories} aria-labelledby="categories-label" />
                                </div>
                            )}
                        </Panel>

                        <Panel>
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <p className={labelClass}>PACKAGES</p>
                                <div className="flex gap-2">
                                    <button type="button" onClick={selectAll} className={smallButton} disabled={importable.length === 0}>Select all</button>
                                    <button type="button" onClick={selectNone} className={smallButton} disabled={selected.size === 0}>Clear</button>
                                </div>
                            </div>
                            {preview.packages.length === 0 ? (
                                <p className="mt-6 text-sm font-medium text-white/45">This catalog has no packages to import.</p>
                            ) : (
                                groups.map(([groupKey, group]) => (
                                    <section key={groupKey || "none"} className="mt-6" aria-label={group.name}>
                                        <h3 className="flex items-center gap-2 text-sm font-bold text-white/70">
                                            {group.name}
                                            <span className="font-mono text-[11px] font-medium text-white/30">{group.items.length}</span>
                                        </h3>
                                        <ul className="mt-3 flex flex-col gap-2">
                                            {group.items.map((item) => (
                                                <PackageRow key={item.ref} item={item} checked={selected.has(item.ref)} onToggle={toggle} disabledByLimit={atLimit} />
                                            ))}
                                        </ul>
                                    </section>
                                ))
                            )}
                        </Panel>

                        <div className="sticky bottom-4 z-10 rounded-2xl border border-white/[0.08] bg-[#0d0d0f]/95 p-4 backdrop-blur sm:p-5">
                            {importError && <p role="alert" className="mb-3 text-xs font-bold text-red-400">{importError}</p>}
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <p className="text-xs font-medium text-white/50" aria-live="polite">
                                    <span className="font-bold text-white">{selected.size}</span> selected
                                    {withCategories && newCategories > 0 ? `, ${newCategories} new server mode${newCategories === 1 ? "" : "s"}` : ""}
                                </p>
                                <div className="flex flex-wrap gap-2">
                                    <button type="button" onClick={() => setStep(0)} disabled={busy} className={secondaryButton}>
                                        <FontAwesomeIcon icon={faArrowLeft} className="text-xs" aria-hidden="true" /> Back
                                    </button>
                                    <button type="button" onClick={runImport} disabled={busy || selected.size === 0} className={`${primaryButton} qs-press`}>
                                        {busy && <span className="loader-sm" aria-hidden="true" />}
                                        {busy ? "Importing..." : selected.size ? `Import ${selected.size} as hidden` : "Import"}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {step === 2 && result && (
                    <div className="qs-fade mt-4 flex flex-col gap-4">
                        <Panel>
                            <div className="flex items-start gap-4">
                                <SuccessMark className="h-12 w-12" />
                                <div className="min-w-0">
                                    <h2 ref={headingRef} tabIndex={-1} className="text-lg font-bold text-white outline-none">
                                        {result.created.length} product{result.created.length === 1 ? "" : "s"} imported as hidden
                                    </h2>
                                    <p className="mt-1.5 text-sm font-medium text-white/45">
                                        {result.categoriesCreated ? `${result.categoriesCreated} server mode${result.categoriesCreated === 1 ? "" : "s"} created. ` : ""}
                                        Players cannot see them yet. Finish each one below, then switch on Show in store.
                                    </p>
                                </div>
                            </div>
                            <div className="mt-6 flex flex-wrap gap-2">
                                <Link href={`/app/shop/${id}/products`} className={`${primaryButton} qs-press`}>
                                    Go to products <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
                                </Link>
                                <button type="button" onClick={restart} className={secondaryButton}>Import more</button>
                            </div>
                        </Panel>

                        {result.created.length > 0 && (
                            <Panel label="FINISH BY HAND" title="What each product still needs">
                                <ul className="mt-6 flex flex-col gap-2">
                                    {result.created.map((product) => (
                                        <li key={product.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5 sm:p-4">
                                            <div className="min-w-0 flex-1">
                                                <p className="break-words text-sm font-bold text-white">{product.name}</p>
                                                <ul className="mt-2 flex flex-col gap-1">
                                                    {["Add the commands that deliver it.", ...product.issues].map((todo) => (
                                                        <li key={todo} className="flex gap-2 text-xs font-medium leading-5 text-white/50">
                                                            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-purple-400" aria-hidden="true" />
                                                            {todo}
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                            <Link href={`/app/shop/${id}/products/${product.id}`} className={smallButton}>
                                                <FontAwesomeIcon icon={faPen} className="text-[10px]" aria-hidden="true" /> Edit
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </Panel>
                        )}

                        {result.skipped.length > 0 && (
                            <Panel label="NOT IMPORTED" title="Add these by hand if you still sell them">
                                <ul className="mt-6 flex flex-col gap-2">
                                    {result.skipped.map((item) => (
                                        <li key={item.ref} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5 sm:p-4">
                                            <p className="break-words text-sm font-bold text-white">{item.name}</p>
                                            <p className="mt-1 text-xs font-medium leading-5 text-white/45">{item.reason}</p>
                                        </li>
                                    ))}
                                </ul>
                            </Panel>
                        )}

                        <p className="flex gap-2.5 px-1 text-xs font-medium leading-5 text-white/40">
                            <FontAwesomeIcon icon={faCircleInfo} className="mt-1 shrink-0 text-[10px]" aria-hidden="true" />
                            Before you go live, read the seller guide on what Minecraft servers may sell and how to keep your Stripe account healthy.
                            <Link href="/docs#minecraft-rules" className="shrink-0 font-bold text-white/60 underline-offset-2 hover:text-white hover:underline">Open</Link>
                        </p>
                    </div>
                )}
            </div>
        </main>
    );
}
