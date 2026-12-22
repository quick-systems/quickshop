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
import { useT } from "@/components/i18n/I18nProvider";
import { msg } from "@/lib/msg";

const STEPS = [
    { id: "source", label: msg("Connect") },
    { id: "review", label: msg("Choose") },
    { id: "done", label: msg("Finish") },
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
            ? msg("Too many imports in a short time. Wait a few minutes and try again.")
            : data?.message || msg("Something went wrong. Try again in a minute.");
        throw new Error(message);
    }
    return data;
}

function defaultSelection(packages) {
    return new Set(packages.filter((item) => !item.blocked && !item.exists).slice(0, MAX_IMPORT_PACKAGES).map((item) => item.ref));
}

function PackageRow({ item, checked, onToggle, disabledByLimit }) {
    const t = useT();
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
                        {item.name && item.name !== "Unnamed package" ? item.name : t("Unnamed package")}
                    </label>
                    {item.price !== null && item.price !== undefined && (
                        <span className="shrink-0 text-sm font-semibold tracking-[-0.02em] tabular-nums text-white/80">{formatMoney(item.price, item.currency || "")}</span>
                    )}
                </span>
                {item.description && <span className="mt-1 line-clamp-2 block whitespace-pre-line break-words text-xs font-medium leading-5 text-white/40">{item.description}</span>}
                <span id={`${id}-meta`} className="mt-2 flex flex-wrap gap-1.5">
                    {item.blocked && <Badge tone="danger">{t("Not imported")}</Badge>}
                    {item.exists && !item.blocked && <Badge tone="info">{t("Already in shop")}</Badge>}
                    {item.maxPerOrder === 1 && <Badge tone="muted">{t("1 per order")}</Badge>}
                    {item.issues.length > 0 && <Badge tone="warning">{t("{count} to check", { count: item.issues.length })}</Badge>}
                </span>
                {item.blocked && <span className="mt-2 block text-xs font-medium leading-5 text-red-300/80">{t.api(item.blocked)}</span>}
                {!item.blocked && item.issues.length > 0 && (
                    <ul className="mt-2 flex flex-col gap-1">
                        {item.issues.map((issue) => (
                            <li key={issue} className="flex gap-2 text-xs font-medium leading-5 text-amber-200/70">
                                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-amber-300/70" aria-hidden="true" />
                                {t.api(issue)}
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
    const t = useT();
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
            if (!byCategory.has(groupKey)) byCategory.set(groupKey, { name: item.categoryName || null, items: [] });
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
            setKeyError(t("Paste your {source} {key}.", { source: meta.label, key: t(meta.keyLabel).toLowerCase() }));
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
            setKeyError(t.api(error.message));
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
            setImportError(t.api(error.message));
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
                    back={{ href: `/app/shop/${id}/products`, label: t("Products") }}
                    eyebrow={t("IMPORT")}
                    title={t("Bring your packages over")}
                    description={t("Copy categories and packages from Tebex or CraftingStore into this shop. They arrive hidden, so nothing goes on sale until you have checked them.")}
                />

                <div className="mt-8">
                    <StepProgress steps={STEPS.map((entry) => ({ ...entry, label: t(entry.label) }))} current={step} label={t("Import steps")} />
                    <p className="sr-only" aria-live="polite">{t("Step {number} of {total}: {label}", { number: step + 1, total: STEPS.length, label: t(STEPS[step].label) })}</p>
                </div>

                {step === 0 && (
                    <Panel className="qs-rise mt-4">
                        <form onSubmit={loadPreview} noValidate>
                            <h2 ref={headingRef} tabIndex={-1} className="text-lg font-bold text-white outline-none">{t("Where are your packages now?")}</h2>
                            <div className="mt-5 grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label={t("Import from")}>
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
                                                <span className="block text-xs font-medium text-white/45">{t("Categories, prices, descriptions and images")}</span>
                                            </span>
                                            <ChoiceMark on={active} />
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="mt-8">
                                <label htmlFor={keyId} className="text-sm font-bold text-white">{t(meta.keyLabel)}</label>
                                <input
                                    id={keyId}
                                    type="password"
                                    autoComplete="off"
                                    spellCheck={false}
                                    value={key}
                                    maxLength={200}
                                    placeholder={t(meta.keyPlaceholder)}
                                    onChange={(event) => {
                                        setKey(event.target.value);
                                        if (keyError) setKeyError(null);
                                    }}
                                    aria-invalid={Boolean(keyError)}
                                    aria-describedby={`${keyId}-help${keyError ? ` ${keyId}-error` : ""}`}
                                    className={`mt-3 ${inputBase} py-3 font-mono ${keyError ? "border-red-500/50" : ""}`}
                                />
                                <p id={`${keyId}-help`} className="mt-2 text-xs font-medium leading-5 text-white/35">{t(meta.keyHelp)}</p>
                                <FieldError key={attempt} id={`${keyId}-error`}>{keyError}</FieldError>
                            </div>

                            <p className="mt-6 flex gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-3 text-xs font-medium leading-5 text-white/50">
                                <FontAwesomeIcon icon={faLock} className="mt-1 shrink-0 text-[10px] text-purple-400" aria-hidden="true" />
                                {t("quickshop uses this key only to read your catalog for this import. It is never stored or logged, and quickshop changes nothing on {source}.", { source: meta.label })}
                            </p>

                            <div className="mt-8 flex flex-wrap items-center gap-3">
                                <button type="submit" disabled={busy} className={`${primaryButton} qs-press px-5 py-2.5`}>
                                    {busy && <span className="loader-sm" aria-hidden="true" />}
                                    {busy ? t("Reading your catalog...") : t("Load packages")}
                                </button>
                                <Link href="/docs#import" className={textLink}>{t("How importing works")}</Link>
                            </div>
                        </form>
                    </Panel>
                )}

                {step === 1 && preview && (
                    <div className="qs-fade mt-4 flex flex-col gap-4">
                        <Panel>
                            <h2 ref={headingRef} tabIndex={-1} className="text-lg font-bold text-white outline-none">
                                {preview.store.name
                                    ? t.n(preview.packages.length, "{count} package found in {store}", "{count} packages found in {store}", { store: preview.store.name })
                                    : t.n(preview.packages.length, "{count} package found", "{count} packages found")}
                            </h2>
                            <p className="mt-1.5 text-sm font-medium text-white/45">
                                {blockedCount
                                    ? t("{count} can be imported, {blocked} cannot. Up to {max} at a time.", { count: importable.length, blocked: blockedCount, max: MAX_IMPORT_PACKAGES })
                                    : t("{count} can be imported. Up to {max} at a time.", { count: importable.length, max: MAX_IMPORT_PACKAGES })}
                            </p>
                            {preview.notes.length > 0 && (
                                <ul className="mt-5 flex flex-col gap-2">
                                    {preview.notes.map((note) => (
                                        <li key={note} className="flex gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-3.5 py-3 text-xs font-medium leading-5 text-amber-100/80">
                                            <FontAwesomeIcon icon={faTriangleExclamation} className="mt-1 shrink-0 text-[10px] text-amber-300" aria-hidden="true" />
                                            {t.api(note)}
                                        </li>
                                    ))}
                                </ul>
                            )}
                            {preview.categories.length > 0 && (
                                <div className="mt-6 flex items-start justify-between gap-4 border-t border-white/5 pt-6">
                                    <div className="min-w-0">
                                        <p id="categories-label" className="text-sm font-bold text-white">{t("Create server modes from categories")}</p>
                                        <p className="mt-1 text-xs font-medium leading-5 text-white/40">
                                            {t("Groups the products on your store like on {source}. The modes get no internal address, so any server delivers them. Modes with the same name are reused.", { source: IMPORT_SOURCES[preview.source].label })}
                                        </p>
                                    </div>
                                    <Switch checked={withCategories} onChange={setWithCategories} aria-labelledby="categories-label" />
                                </div>
                            )}
                        </Panel>

                        <Panel>
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <p className={labelClass}>{t("PACKAGES")}</p>
                                <div className="flex gap-2">
                                    <button type="button" onClick={selectAll} className={smallButton} disabled={importable.length === 0}>{t("Select all")}</button>
                                    <button type="button" onClick={selectNone} className={smallButton} disabled={selected.size === 0}>{t("Clear")}</button>
                                </div>
                            </div>
                            {preview.packages.length === 0 ? (
                                <p className="mt-6 text-sm font-medium text-white/45">{t("This catalog has no packages to import.")}</p>
                            ) : (
                                groups.map(([groupKey, group]) => (
                                    <section key={groupKey || "none"} className="mt-6" aria-label={group.name || t("No category")}>
                                        <h3 className="flex items-center gap-2 text-sm font-bold text-white/70">
                                            {group.name || t("No category")}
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
                                    {t.n(selected.size, "{count} selected", "{count} selected", { count: <span className="font-bold text-white">{selected.size}</span> })}
                                    {withCategories && newCategories > 0 ? t.n(newCategories, ", {count} new server mode", ", {count} new server modes") : ""}
                                </p>
                                <div className="flex flex-wrap gap-2">
                                    <button type="button" onClick={() => setStep(0)} disabled={busy} className={secondaryButton}>
                                        <FontAwesomeIcon icon={faArrowLeft} className="text-xs" aria-hidden="true" /> {t("Back")}
                                    </button>
                                    <button type="button" onClick={runImport} disabled={busy || selected.size === 0} className={`${primaryButton} qs-press`}>
                                        {busy && <span className="loader-sm" aria-hidden="true" />}
                                        {busy ? t("Importing...") : selected.size ? t.n(selected.size, "Import {count} as hidden", "Import {count} as hidden") : t("Import")}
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
                                        {t.n(result.created.length, "{count} product imported as hidden", "{count} products imported as hidden")}
                                    </h2>
                                    <p className="mt-1.5 text-sm font-medium text-white/45">
                                        {result.categoriesCreated ? `${t.n(result.categoriesCreated, "{count} server mode created.", "{count} server modes created.")} ` : ""}
                                        {t("Players cannot see them yet. Finish each one below, then switch on Show in store.")}
                                    </p>
                                </div>
                            </div>
                            <div className="mt-6 flex flex-wrap gap-2">
                                <Link href={`/app/shop/${id}/products`} className={`${primaryButton} qs-press`}>
                                    {t("Go to products")} <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
                                </Link>
                                <button type="button" onClick={restart} className={secondaryButton}>{t("Import more")}</button>
                            </div>
                        </Panel>

                        {result.created.length > 0 && (
                            <Panel label={t("FINISH BY HAND")} title={t("What each product still needs")}>
                                <ul className="mt-6 flex flex-col gap-2">
                                    {result.created.map((product) => (
                                        <li key={product.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5 sm:p-4">
                                            <div className="min-w-0 flex-1">
                                                <p className="break-words text-sm font-bold text-white">{product.name}</p>
                                                <ul className="mt-2 flex flex-col gap-1">
                                                    {[t("Add the commands that deliver it."), ...product.issues.map((issue) => t.api(issue))].map((todo) => (
                                                        <li key={todo} className="flex gap-2 text-xs font-medium leading-5 text-white/50">
                                                            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-purple-400" aria-hidden="true" />
                                                            {todo}
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                            <Link href={`/app/shop/${id}/products/${product.id}`} className={smallButton}>
                                                <FontAwesomeIcon icon={faPen} className="text-[10px]" aria-hidden="true" /> {t("Edit")}
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </Panel>
                        )}

                        {result.skipped.length > 0 && (
                            <Panel label={t("NOT IMPORTED")} title={t("Add these by hand if you still sell them")}>
                                <ul className="mt-6 flex flex-col gap-2">
                                    {result.skipped.map((item) => (
                                        <li key={item.ref} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5 sm:p-4">
                                            <p className="break-words text-sm font-bold text-white">{item.name === "Unnamed package" ? t("Unnamed package") : item.name}</p>
                                            <p className="mt-1 text-xs font-medium leading-5 text-white/45">{t.api(item.reason)}</p>
                                        </li>
                                    ))}
                                </ul>
                            </Panel>
                        )}

                        <p className="flex gap-2.5 px-1 text-xs font-medium leading-5 text-white/40">
                            <FontAwesomeIcon icon={faCircleInfo} className="mt-1 shrink-0 text-[10px]" aria-hidden="true" />
                            {t("Before you go live, read the seller guide on what Minecraft servers may sell and how to keep your Stripe account healthy.")}
                            <Link href="/docs#minecraft-rules" className="shrink-0 font-bold text-white/60 underline-offset-2 hover:text-white hover:underline">{t("Open")}</Link>
                        </p>
                    </div>
                )}
            </div>
        </main>
    );
}
