"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useParams } from "next/navigation";
import { useSession, signIn } from "next-auth/react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
    faArrowUpRightFromSquare,
    faBold,
    faDesktop,
    faItalic,
    faLink,
    faMobileScreen,
    faPlus,
    faTrash,
} from "@fortawesome/free-solid-svg-icons";
import ConfirmDialog from "@/components/ConfirmDialog";
import { usePopup } from "@/components/PopUpContext";
import { useToast } from "@/components/ToastContext";
import { PageSkeleton } from "@/components/Skeleton";
import { ErrorState, PageHeader, Switch, dangerButton, focusRing, iconButton, iconDangerButton, inputBase, labelClass, pageClass, primaryButton, secondaryButton, segmentClass, segmentGroup } from "@/components/dash/ui";
import useUnsavedGuard from "@/components/useUnsavedGuard";
import StorefrontMotd from "@/components/storefront/StorefrontMotd";
import { MOTD_LIMITS, MOTD_TONES, hasMotdContent } from "@/lib/motd";

const FRAME_DOC =
    '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0"></body></html>';

const TONES = {
    info: { label: "Info", active: "border-purple-500/60 bg-purple-500/15 text-purple-300" },
    success: { label: "Success", active: "border-emerald-500/60 bg-emerald-500/15 text-emerald-300" },
    warning: { label: "Warning", active: "border-amber-500/60 bg-amber-500/15 text-amber-300" },
    danger: { label: "Danger", active: "border-red-500/60 bg-red-500/15 text-red-300" },
};

let nextLinkKey = 0;
const linkRow = (label = "", url = "") => ({ key: ++nextLinkKey, label, url });

const emptyDraft = () => ({
    enabled: false,
    title: "",
    body: "",
    notice: "",
    highlight: { text: "", tone: "info" },
    links: [],
});

function fromServer(motd) {
    if (!motd) return emptyDraft();
    return {
        enabled: motd.enabled === true,
        title: motd.title ?? "",
        body: motd.body ?? "",
        notice: motd.notice ?? "",
        highlight: {
            text: motd.highlight?.text ?? "",
            tone: MOTD_TONES.includes(motd.highlight?.tone) ? motd.highlight.tone : "info",
        },
        links: Array.isArray(motd.links) ? motd.links.map((link) => linkRow(link.label, link.url)) : [],
    };
}

function toPayload(draft) {
    return {
        enabled: draft.enabled,
        title: draft.title,
        body: draft.body,
        notice: draft.notice,
        highlight: { text: draft.highlight.text, tone: draft.highlight.tone },
        links: draft.links
            .map((link) => ({ label: link.label.trim(), url: link.url.trim() }))
            .filter((link) => link.label || link.url),
    };
}

function rootAttributes(root) {
    const attributes = {};
    for (const [name, value] of Object.entries(root?.attributes ?? {})) {
        if (/^data-[a-z-]{1,30}$/.test(name) && typeof value === "string") attributes[name] = value;
    }
    return attributes;
}

function PreviewFrame({ preview, motd, mobile }) {
    const [frameBody, setFrameBody] = useState(null);
    const className = typeof preview?.root?.className === "string" ? preview.root.className : "qs-store";

    return (
        <div className="relative">
            {!frameBody && <div aria-hidden="true" className="skeleton absolute inset-0 rounded-xl" />}
            <iframe
                title="MOTD preview"
                srcDoc={FRAME_DOC}
                sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
                onLoad={(event) => setFrameBody(event.currentTarget.contentDocument?.body ?? null)}
                className="mx-auto block h-[420px] max-w-full rounded-xl border border-white/[0.08] bg-black transition-[width] duration-300 motion-reduce:transition-none sm:h-[520px]"
                style={{ width: mobile ? 390 : "100%" }}
            />
            {frameBody &&
                createPortal(
                    <>
                        <style>{typeof preview?.css === "string" ? preview.css : ""}</style>
                        <div className={className} {...rootAttributes(preview?.root)}>
                            <div className="qs-wrap" style={{ paddingTop: 24 }}>
                                <section className="qs-section qs-section-motd" data-section="motd">
                                    <StorefrontMotd motd={motd} />
                                </section>
                            </div>
                        </div>
                    </>,
                    frameBody
                )}
        </div>
    );
}

function Counter({ value, limit }) {
    const over = value.length > limit;
    return (
        <span className={`font-mono text-[10px] ${over ? "text-red-400" : "text-white/30"}`}>
            {value.length}/{limit}
        </span>
    );
}

export default function MotdEditor() {
    const { data: session, status } = useSession();
    const { id } = useParams();
    const { showPopup } = usePopup();
    const { toast } = useToast();
    const [loadedId, setLoadedId] = useState(null);
    const loading = loadedId !== id;
    const [loadError, setLoadError] = useState(null);
    const [attempt, setAttempt] = useState(0);

    const [draft, setDraft] = useState(emptyDraft);
    const [saved, setSaved] = useState(emptyDraft);
    const [updatedAt, setUpdatedAt] = useState(null);
    const [preview, setPreview] = useState(null);
    const [mobile, setMobile] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);

    const bodyRef = useRef(null);
    const noticeRef = useRef(null);


    useEffect(() => {
        if (status === "unauthenticated") {
            signIn("discord", { callbackUrl: window.location.href });
            return;
        }

        if (status === "authenticated" && session?.user?.email) {
            let active = true;
            fetch(`/api/shops/${id}/motd`, { cache: "no-store" })
                .then((res) => res.json())
                .then((data) => {
                    if (!active) return;
                    if (data.error) {
                        setLoadError(data.message || "Could not load the MOTD.");
                    } else {
                        const loaded = fromServer(data.motd);
                        setDraft(loaded);
                        setSaved(loaded);
                        setUpdatedAt(data.motd?.updatedAt ?? null);
                        setPreview(data.preview ?? null);
                        setLoadError(null);
                    }
                    setLoadedId(id);
                })
                .catch(() => {
                    if (!active) return;
                    setLoadError("Could not load the MOTD.");
                    setLoadedId(id);
                });
            return () => {
                active = false;
            };
        }
    }, [status, session?.user?.email, id, attempt]);

    const payload = useMemo(() => toPayload(draft), [draft]);
    const dirty = useMemo(() => JSON.stringify(payload) !== JSON.stringify(toPayload(saved)), [payload, saved]);
    const previewMotd = useMemo(() => ({ ...payload, enabled: true }), [payload]);
    const previewEmpty = !hasMotdContent(previewMotd);
    const guard = useUnsavedGuard(dirty && !busy);
    const saveRef = useRef(null);

    useEffect(() => {
        const onKey = (event) => {
            if (!(event.metaKey || event.ctrlKey) || event.altKey || event.key.toLowerCase() !== "s") return;
            event.preventDefault();
            saveRef.current?.();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);

    const update = (field, value) => setDraft((prev) => ({ ...prev, [field]: value }));
    const updateHighlight = (patch) => setDraft((prev) => ({ ...prev, highlight: { ...prev.highlight, ...patch } }));
    const updateLink = (key, patch) =>
        setDraft((prev) => ({ ...prev, links: prev.links.map((link) => (link.key === key ? { ...link, ...patch } : link)) }));
    const removeLink = (key) => setDraft((prev) => ({ ...prev, links: prev.links.filter((link) => link.key !== key) }));
    const addLink = () =>
        setDraft((prev) => (prev.links.length >= MOTD_LIMITS.links ? prev : { ...prev, links: [...prev.links, linkRow()] }));

    const wrapSelection = (ref, field, before, after, placeholder) => {
        const element = ref.current;
        const value = draft[field];
        const start = element?.selectionStart ?? value.length;
        const end = element?.selectionEnd ?? value.length;
        const selected = value.slice(start, end) || placeholder;
        const next = `${value.slice(0, start)}${before}${selected}${after}${value.slice(end)}`;
        if (next.length > MOTD_LIMITS[field]) {
            toast("Too long", `This field can hold at most ${MOTD_LIMITS[field]} characters.`, { type: "error" });
            return;
        }
        update(field, next);
        requestAnimationFrame(() => {
            if (!element) return;
            element.focus();
            element.setSelectionRange(start + before.length, start + before.length + selected.length);
        });
    };

    const save = async () => {
        if (busy || !dirty) return;
        setBusy(true);
        setError(null);
        try {
            const res = await fetch(`/api/shops/${id}/motd`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            const data = await res.json().catch(() => ({ error: true, message: "Could not save the MOTD." }));
            if (data.error) {
                setError(data.message);
                toast("Couldn't save", data.message, { type: "error" });
            } else {
                const next = fromServer(data.motd);
                setDraft(next);
                setSaved(next);
                setUpdatedAt(data.motd?.updatedAt ?? null);
                toast(
                    "MOTD saved",
                    next.enabled && hasMotdContent(toPayload(next)) ? "It is live on your store." : "Saved. It stays hidden until you turn it on.",
                    { type: "success" }
                );
            }
        } catch {
            setError("Could not save the MOTD.");
            toast("Couldn't save", "Please try again.", { type: "error" });
        }
        setBusy(false);
    };

    useEffect(() => {
        saveRef.current = save;
    });

    const clearAll = () => {
        showPopup(
            "Clear the MOTD?",
            "This empties every field in the editor. Nothing changes on your store until you save.",
            null,
            null,
            () => setDraft(emptyDraft()),
            "Clear fields",
            "Keep it",
            true
        );
    };

    const inputClass = `${inputBase} px-4 py-2.5`;
    const toolClass = `${iconButton} h-8 w-8 text-xs`;

    if (loading) return <PageSkeleton rows={3} wide />;

    return (
        <main className={pageClass}>
            <div className="mx-auto w-full max-w-6xl">
                <PageHeader
                    back={{ href: `/app/shop/${id}`, label: "Shop" }}
                    eyebrow="MESSAGE OF THE DAY"
                    title="Talk to your players"
                    description="Shown on your store in the MOTD section of your theme."
                    actions={
                        <Link href={`/shop/${id}`} target="_blank" rel="noopener noreferrer" className={secondaryButton}>
                            <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-xs" aria-hidden="true" /> View store
                        </Link>
                    }
                />

                {loadError ? (
                    <div className="mt-8">
                        <ErrorState
                            title="The MOTD could not be loaded"
                            text={loadError}
                            onRetry={() => {
                                setLoadedId(null);
                                setLoadError(null);
                                setAttempt((value) => value + 1);
                            }}
                        />
                    </div>
                ) : (
                    <div className="mt-8 grid gap-6 lg:grid-cols-2">
                        <div className="flex flex-col gap-4">
                            <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.08] qs-surface p-5 sm:p-6">
                                <div>
                                    <h2 className="text-sm font-bold text-white">Show on my store</h2>
                                    <p className="mt-1 text-xs font-medium text-white/40">
                                        {updatedAt
                                            ? `Last saved ${new Date(updatedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}`
                                            : "Not saved yet"}
                                    </p>
                                </div>
                                <Switch checked={draft.enabled} onChange={(value) => update("enabled", value)} aria-label="Show the MOTD on my store" />
                            </div>

                            <div className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] qs-surface p-5 sm:p-6">
                                <div>
                                    <div className="flex items-center justify-between">
                                        <label htmlFor="motd-highlight" className={labelClass}>HIGHLIGHT</label>
                                        <Counter value={draft.highlight.text} limit={MOTD_LIMITS.highlight} />
                                    </div>
                                    <input
                                        id="motd-highlight"
                                        value={draft.highlight.text}
                                        onChange={(e) => updateHighlight({ text: e.target.value })}
                                        maxLength={MOTD_LIMITS.highlight}
                                        placeholder="Summer sale: 20% off all ranks"
                                        className={`${inputClass} mt-2`}
                                    />
                                    <div className="mt-2 flex flex-wrap gap-2">
                                        {MOTD_TONES.map((tone) => (
                                            <button
                                                key={tone}
                                                type="button"
                                                onClick={() => updateHighlight({ tone })}
                                                aria-pressed={draft.highlight.tone === tone}
                                                className={`inline-flex cursor-pointer items-center rounded-full border px-3 py-1.5 text-xs font-bold transition-colors duration-200 ${focusRing} ${
                                                    draft.highlight.tone === tone ? TONES[tone].active : "border-white/[0.08] bg-white/5 text-white/55 hover:border-white/25 hover:text-white"
                                                }`}
                                            >
                                                {TONES[tone].label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div>
                                    <div className="flex items-center justify-between">
                                        <label htmlFor="motd-title" className={labelClass}>TITLE</label>
                                        <Counter value={draft.title} limit={MOTD_LIMITS.title} />
                                    </div>
                                    <input
                                        id="motd-title"
                                        value={draft.title}
                                        onChange={(e) => update("title", e.target.value)}
                                        maxLength={MOTD_LIMITS.title}
                                        placeholder="Welcome to the server"
                                        className={`${inputClass} mt-2`}
                                    />
                                </div>

                                <div>
                                    <div className="flex items-center justify-between gap-2">
                                        <label htmlFor="motd-body" className={labelClass}>MESSAGE</label>
                                        <div className="flex items-center gap-1">
                                            <button type="button" aria-label="Bold" onClick={() => wrapSelection(bodyRef, "body", "**", "**", "bold text")} className={toolClass}>
                                                <FontAwesomeIcon icon={faBold} />
                                            </button>
                                            <button type="button" aria-label="Italic" onClick={() => wrapSelection(bodyRef, "body", "*", "*", "italic text")} className={toolClass}>
                                                <FontAwesomeIcon icon={faItalic} />
                                            </button>
                                            <button type="button" aria-label="Link" onClick={() => wrapSelection(bodyRef, "body", "[", "](https://)", "label")} className={toolClass}>
                                                <FontAwesomeIcon icon={faLink} />
                                            </button>
                                            <span className="ml-2">
                                                <Counter value={draft.body} limit={MOTD_LIMITS.body} />
                                            </span>
                                        </div>
                                    </div>
                                    <textarea
                                        id="motd-body"
                                        ref={bodyRef}
                                        value={draft.body}
                                        onChange={(e) => update("body", e.target.value)}
                                        maxLength={MOTD_LIMITS.body}
                                        rows={6}
                                        placeholder="Tell players what is new on the server."
                                        className={`${inputClass} mt-2 resize-y`}
                                    />
                                    <p className="mt-2 text-xs font-medium text-white/40">
                                        **bold**, *italic*, [label](https://example.com) and line breaks. Everything else shows as plain text.
                                    </p>
                                </div>

                                <div>
                                    <div className="flex items-center justify-between gap-2">
                                        <label htmlFor="motd-notice" className={labelClass}>NOTICE</label>
                                        <div className="flex items-center gap-1">
                                            <button type="button" aria-label="Bold notice" onClick={() => wrapSelection(noticeRef, "notice", "**", "**", "bold text")} className={toolClass}>
                                                <FontAwesomeIcon icon={faBold} />
                                            </button>
                                            <button type="button" aria-label="Italic notice" onClick={() => wrapSelection(noticeRef, "notice", "*", "*", "italic text")} className={toolClass}>
                                                <FontAwesomeIcon icon={faItalic} />
                                            </button>
                                            <span className="ml-2">
                                                <Counter value={draft.notice} limit={MOTD_LIMITS.notice} />
                                            </span>
                                        </div>
                                    </div>
                                    <textarea
                                        id="motd-notice"
                                        ref={noticeRef}
                                        value={draft.notice}
                                        onChange={(e) => update("notice", e.target.value)}
                                        maxLength={MOTD_LIMITS.notice}
                                        rows={2}
                                        placeholder="Maintenance on Sunday at 10:00."
                                        className={`${inputClass} mt-2 resize-y`}
                                    />
                                </div>
                            </div>

                            <div className="rounded-2xl border border-white/[0.08] qs-surface p-5 sm:p-6">
                                <div className="flex items-center justify-between">
                                    <p className={labelClass}>LINKS</p>
                                    <span className="font-mono text-[10px] text-white/30">
                                        {draft.links.length}/{MOTD_LIMITS.links}
                                    </span>
                                </div>
                                <div className="mt-3 flex flex-col gap-2">
                                    {draft.links.length === 0 && (
                                        <p className="rounded-xl border border-dashed border-white/[0.08] px-4 py-6 text-center text-xs font-medium text-white/30">
                                            Add buttons for your Discord, rules or website.
                                        </p>
                                    )}
                                    {draft.links.map((link, index) => (
                                        <div key={link.key} className="flex flex-col gap-2 sm:flex-row">
                                            <input
                                                value={link.label}
                                                onChange={(e) => updateLink(link.key, { label: e.target.value })}
                                                maxLength={MOTD_LIMITS.linkLabel}
                                                placeholder="Discord"
                                                aria-label={`Link ${index + 1} label`}
                                                className={`${inputClass} sm:w-40`}
                                            />
                                            <input
                                                value={link.url}
                                                onChange={(e) => updateLink(link.key, { url: e.target.value })}
                                                maxLength={MOTD_LIMITS.url}
                                                placeholder="https://discord.gg/..."
                                                inputMode="url"
                                                aria-label={`Link ${index + 1} URL`}
                                                className={`${inputClass} font-mono sm:flex-1`}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => removeLink(link.key)}
                                                aria-label={`Remove link ${index + 1}`}
                                                className={`${iconDangerButton} self-end sm:self-center`}
                                            >
                                                <FontAwesomeIcon icon={faTrash} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                                <button
                                    type="button"
                                    onClick={addLink}
                                    disabled={draft.links.length >= MOTD_LIMITS.links}
                                    className={`${secondaryButton} mt-3`}
                                >
                                    <FontAwesomeIcon icon={faPlus} className="text-xs" aria-hidden="true" /> Add link
                                </button>
                                <p className="mt-2 text-xs font-medium text-white/40">Only https links are accepted.</p>
                            </div>

                            {error && (
                                <p role="alert" className="qs-error-in rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300">
                                    {error}
                                </p>
                            )}

                            <div className="sticky bottom-0 z-10 -mx-2 flex flex-wrap items-center gap-2 rounded-2xl border border-white/[0.08] bg-black/80 p-2 backdrop-blur-md lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
                                <span
                                    aria-live="polite"
                                    className={`order-last w-full text-xs font-bold lg:order-none lg:w-auto ${dirty ? "text-amber-300" : "text-white/30"}`}
                                >
                                    {busy ? "Saving..." : dirty ? "Unsaved changes" : "All changes saved"}
                                </span>
                                <button
                                    type="button"
                                    title="Save (Ctrl or Cmd + S)"
                                    onClick={save}
                                    disabled={busy || !dirty}
                                    className={`${primaryButton} qs-press px-5 py-2.5`}
                                >
                                    {busy && <span className="loader-sm" aria-hidden="true" />}
                                    {busy ? "Saving..." : "Save"}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setDraft(saved)}
                                    disabled={busy || !dirty}
                                    className={`${secondaryButton} py-2.5`}
                                >
                                    Discard changes
                                </button>
                                <button
                                    type="button"
                                    onClick={clearAll}
                                    disabled={busy}
                                    className={`${dangerButton} ml-auto py-2.5`}
                                >
                                    Clear
                                </button>
                            </div>
                        </div>

                        <div className="lg:sticky lg:top-10 lg:self-start">
                            <div className="rounded-2xl border border-white/[0.08] qs-surface p-5 sm:p-6">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <p className={labelClass}>PREVIEW</p>
                                    <div role="group" aria-label="Preview width" className={segmentGroup}>
                                        {[
                                            { value: false, label: "Desktop", icon: faDesktop },
                                            { value: true, label: "Mobile", icon: faMobileScreen },
                                        ].map((option) => (
                                            <button
                                                key={option.label}
                                                type="button"
                                                onClick={() => setMobile(option.value)}
                                                aria-pressed={mobile === option.value}
                                                className={segmentClass(mobile === option.value)}
                                            >
                                                <FontAwesomeIcon icon={option.icon} aria-hidden="true" />
                                                {option.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                {!draft.enabled && (
                                    <p className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs font-medium text-amber-300">
                                        The MOTD is turned off, so your store does not show it.
                                    </p>
                                )}
                                {previewEmpty && (
                                    <p className="mt-3 rounded-xl border border-dashed border-white/[0.08] px-4 py-2 text-xs font-medium text-white/40">
                                        Fill in a field to see the preview.
                                    </p>
                                )}
                                <div className="mt-4">
                                    <PreviewFrame preview={preview} motd={previewMotd} mobile={mobile} />
                                </div>
                                <p className="mt-3 text-xs font-medium text-white/40">
                                    Rendered with your store&apos;s current theme.
                                </p>
                            </div>
                        </div>
                    </div>
                )}
            </div>
            <ConfirmDialog
                open={Boolean(guard.leaving)}
                title="Leave without saving?"
                confirmLabel="Leave without saving"
                cancelLabel="Stay here"
                danger
                onConfirm={guard.leave}
                onCancel={guard.stay}
            >
                <p>Your MOTD changes are not saved yet. If you leave now they are lost.</p>
            </ConfirmDialog>
        </main>
    );
}
