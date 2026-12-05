"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useParams } from "next/navigation";
import { useSession, signIn } from "next-auth/react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
    faArrowLeft,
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
import { ErrorState } from "@/components/dash/ui";
import useUnsavedGuard from "@/components/useUnsavedGuard";
import StorefrontMotd from "@/components/storefront/StorefrontMotd";
import { MOTD_LIMITS, MOTD_TONES, hasMotdContent } from "@/lib/motd";

const FRAME_DOC =
    '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0"></body></html>';

const TONES = {
    info: { label: "Info", active: "border-purple-500/60 bg-purple-500/15 text-purple-300" },
    success: { label: "Success", active: "border-green-500/60 bg-green-500/15 text-green-300" },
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
                className="mx-auto block h-[420px] max-w-full rounded-xl border border-white/10 bg-black transition-[width] duration-300 motion-reduce:transition-none sm:h-[520px]"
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
    const [mounted, setMounted] = useState(false);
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
        const timer = setTimeout(() => setMounted(true), 60);
        return () => clearTimeout(timer);
    }, []);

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

    const inputClass =
        "w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-white outline-none transition-colors duration-200 placeholder:text-white/25 focus:border-purple-500/40";
    const toolClass =
        "flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/10 text-xs text-white/50 transition-colors duration-200 hover:border-purple-500/40 hover:text-white";
    const labelClass = "font-mono text-[10px] tracking-[0.3em] text-white/30";

    if (loading) return <PageSkeleton rows={3} wide />;

    return (
        <div className="min-h-screen px-6 pb-16 pt-20 md:pl-72 md:pt-10">
            <div
                className={`mx-auto w-full max-w-6xl transition-[opacity,transform] duration-500 ${
                    mounted ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
                }`}
            >
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <p className="font-mono text-xs tracking-[0.3em] text-purple-500">MESSAGE OF THE DAY</p>
                        <h1 className="mt-3 text-3xl font-black text-white">Talk to your players</h1>
                        <p className="mt-2 text-sm font-medium text-white/40">
                            Shown on your store in the MOTD section of your theme.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Link
                            href={`/shop/${id}`}
                            target="_blank"
                            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
                        >
                            <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="mr-2 text-xs" /> View store
                        </Link>
                        <Link
                            href={`/app/shop/${id}`}
                            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
                        >
                            <FontAwesomeIcon icon={faArrowLeft} className="mr-2 text-xs" /> Back
                        </Link>
                    </div>
                </div>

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
                            <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0d0d0f] p-6">
                                <div>
                                    <h2 className="text-sm font-bold text-white">Show on my store</h2>
                                    <p className="mt-1 text-xs font-medium text-white/40">
                                        {updatedAt
                                            ? `Last saved ${new Date(updatedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}`
                                            : "Not saved yet"}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={draft.enabled}
                                    aria-label="Show the MOTD on my store"
                                    onClick={() => update("enabled", !draft.enabled)}
                                    className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full border outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-purple-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d0d0f] ${
                                        draft.enabled ? "border-purple-500/60 bg-purple" : "border-white/10 bg-white/5"
                                    }`}
                                >
                                    <span
                                        className={`absolute top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-white transition-[left] duration-200 ${
                                            draft.enabled ? "left-6" : "left-1"
                                        }`}
                                    />
                                </button>
                            </div>

                            <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#0d0d0f] p-6">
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
                                                className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-bold transition-colors duration-200 ${
                                                    draft.highlight.tone === tone ? TONES[tone].active : "border-white/10 text-white/40 hover:text-white"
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
                                    <p className="mt-2 text-xs font-medium text-white/30">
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

                            <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-6">
                                <div className="flex items-center justify-between">
                                    <p className={labelClass}>LINKS</p>
                                    <span className="font-mono text-[10px] text-white/30">
                                        {draft.links.length}/{MOTD_LIMITS.links}
                                    </span>
                                </div>
                                <div className="mt-3 flex flex-col gap-2">
                                    {draft.links.length === 0 && (
                                        <p className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-xs font-medium text-white/30">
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
                                                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center self-end rounded-lg border border-white/10 text-sm text-white/40 transition-colors duration-200 hover:border-red-500/40 hover:text-red-500 sm:self-auto"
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
                                    className="mt-3 cursor-pointer rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    <FontAwesomeIcon icon={faPlus} className="mr-2 text-xs" /> Add link
                                </button>
                                <p className="mt-2 text-xs font-medium text-white/30">Only https links are accepted.</p>
                            </div>

                            {error && (
                                <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-400">
                                    {error}
                                </p>
                            )}

                            <div className="sticky bottom-0 z-10 -mx-2 flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-black/80 p-2 backdrop-blur-md lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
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
                                    className="cursor-pointer rounded-xl bg-purple px-5 py-2.5 text-sm font-bold text-white outline-none transition-colors duration-200 hover:bg-purple-500 focus-visible:ring-2 focus-visible:ring-purple-500/60 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {busy ? "Saving..." : "Save"}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setDraft(saved)}
                                    disabled={busy || !dirty}
                                    className="cursor-pointer rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    Discard changes
                                </button>
                                <button
                                    type="button"
                                    onClick={clearAll}
                                    disabled={busy}
                                    className="ml-auto cursor-pointer rounded-xl border border-white/10 px-4 py-2.5 text-sm font-bold text-white/40 transition-colors duration-200 hover:border-red-500/40 hover:text-red-500 disabled:opacity-40"
                                >
                                    Clear
                                </button>
                            </div>
                        </div>

                        <div className="lg:sticky lg:top-10 lg:self-start">
                            <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-6">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <p className={labelClass}>PREVIEW</p>
                                    <div className="flex gap-1 rounded-xl border border-white/10 bg-white/5 p-1">
                                        {[
                                            { value: false, label: "Desktop", icon: faDesktop },
                                            { value: true, label: "Mobile", icon: faMobileScreen },
                                        ].map((option) => (
                                            <button
                                                key={option.label}
                                                type="button"
                                                onClick={() => setMobile(option.value)}
                                                aria-pressed={mobile === option.value}
                                                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition-colors duration-200 ${
                                                    mobile === option.value ? "bg-purple text-white" : "text-white/40 hover:text-white"
                                                }`}
                                            >
                                                <FontAwesomeIcon icon={option.icon} className="mr-1.5" />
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
                                    <p className="mt-3 rounded-xl border border-dashed border-white/10 px-4 py-2 text-xs font-medium text-white/30">
                                        Fill in a field to see the preview.
                                    </p>
                                )}
                                <div className="mt-4">
                                    <PreviewFrame preview={preview} motd={previewMotd} mobile={mobile} />
                                </div>
                                <p className="mt-3 text-xs font-medium text-white/30">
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
        </div>
    );
}
