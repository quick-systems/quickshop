"use client";

// The step-by-step guide that gets a seller's Minecraft server talking to this shop: download the plugin, create a
// key, paste two lines into its config, reload and test. The page listens for the first poll by itself and
// celebrates when it arrives, so the seller never has to guess whether it worked.
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useSession, signIn } from "next-auth/react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
    faArrowRight,
    faArrowUpRightFromSquare,
    faCheck,
    faCopy,
    faDownload,
    faKey,
    faLayerGroup,
    faRotateRight,
    faServer,
    faStore,
    faTicket,
} from "@fortawesome/free-solid-svg-icons";
import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ToastContext";
import { Skeleton } from "@/components/Skeleton";
import { SuccessMark } from "@/components/dash/flow";
import { agoText } from "@/components/dash/ServerStatus";
import { Badge, EmptyState, ErrorState, PageHeader, RedirectingNotice, focusRing, pageClass, primaryButton, secondaryButton, smallButton, textLink } from "@/components/dash/ui";
import { copyText } from "@/lib/clipboard";
import { msg } from "@/lib/msg";
import { createdCredential } from "@/lib/credential-view";
import { LISTEN_EVERY_MS, PLUGIN_CONFIG_PATH, PLUGIN_KEY_PLACEHOLDER, PLUGIN_RELEASES_URL, connectProgress, pluginConfig, shouldListen } from "@/lib/server-connect";

const DAY = 24 * 60 * 60;

// True when the plugin last polled more than a day ago (lastSeen is unix seconds).
const isStale = (lastSeen) => Boolean(lastSeen) && Math.floor(Date.now() / 1000) - lastSeen > DAY;
// Connected means a plugin polled within the last day. An older poll counts as "was connected", and the page keeps
// listening for it to come back.
const isLive = (body) => Boolean(body?.shop?.last_plugin_at) && !isStale(body.shop.last_plugin_at);
const downloadedKey = (id) => `qs-connect-downloaded:${id}`;

// The store, the server and the line between them: a light runs along it while the page listens, and it turns
// green once the plugin has polled.
function LinkVisual({ state }) {
    const t = useT();
    const live = state === "connected";
    const listening = state === "listening";
    const end = (icon, label, lit) => (
        <span className="flex w-20 shrink-0 flex-col items-center gap-2 sm:w-24">
            <span
                className={`flex h-14 w-14 items-center justify-center rounded-2xl border text-xl transition-colors duration-500 sm:h-16 sm:w-16 ${
                    lit ? "border-emerald-400/50 bg-emerald-400/10 text-emerald-300 shadow-[0_0_24px_rgba(52,211,153,0.25)]" : "border-white/[0.1] bg-white/[0.04] text-white/70"
                }`}
            >
                <FontAwesomeIcon icon={icon} />
            </span>
            <span className="text-center text-[11px] font-semibold text-white/45">{label}</span>
        </span>
    );
    return (
        <div className="flex items-start justify-center gap-2 sm:gap-4" aria-hidden="true">
            {end(faStore, t("Your store"), live)}
            <span className="relative mt-7 h-px min-w-12 flex-1 sm:mt-8">
                <span
                    className={`absolute inset-0 transition-colors duration-500 ${
                        live ? "bg-emerald-400/60" : listening ? "bg-purple-500/30" : "border-t border-dashed border-white/15 bg-transparent"
                    }`}
                />
                {listening && (
                    <>
                        <span className="qs-run h-1.5 w-1.5 rounded-full bg-purple-300 shadow-[0_0_10px_rgba(192,132,252,0.9)]" style={{ "--dur": "2.4s" }} />
                        <span className="qs-run h-1.5 w-1.5 rounded-full bg-purple-300 shadow-[0_0_10px_rgba(192,132,252,0.9)]" style={{ "--dur": "2.4s", "--d": "1200ms" }} />
                    </>
                )}
                {live && (
                    <span className="qs-mark absolute left-1/2 top-1/2 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-emerald-400 text-[10px] text-black">
                        <FontAwesomeIcon icon={faCheck} />
                    </span>
                )}
            </span>
            {end(faServer, t("Your server"), live)}
        </div>
    );
}

function StepCard({ number, state, title, text, children, index }) {
    const t = useT();
    const current = state === "current";
    const done = state === "done";
    return (
        <li
            className={`qs-rise rounded-2xl border qs-surface p-5 transition-colors duration-300 sm:p-7 ${current ? "border-purple-500/50 shadow-[0_0_0_1px_rgba(168,85,247,0.15)]" : "border-white/[0.08]"}`}
            style={{ "--i": index }}
            aria-current={current ? "step" : undefined}
        >
            <div className="flex items-start gap-4">
                {done ? (
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-400/15 text-sm text-emerald-300" aria-hidden="true">
                        <FontAwesomeIcon icon={faCheck} className="qs-mark" />
                    </span>
                ) : (
                    <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-bold ${current ? "border-purple-500 bg-purple-500/15 text-white" : "border-white/[0.1] text-white/40"}`}
                        aria-hidden="true"
                    >
                        {number}
                    </span>
                )}
                <div className="min-w-0 flex-1">
                    <h2 className={`flex flex-wrap items-center gap-2 text-base font-semibold tracking-[-0.01em] sm:text-[17px] ${done ? "text-white/60" : "text-white"}`}>
                        <span className="sr-only">{t("Step {number}:", { number })} </span>
                        {title}
                        {done && <span className="sr-only">{t(", done")}</span>}
                        {current && <Badge tone="pro">{t("Next")}</Badge>}
                    </h2>
                    {text && <p className="mt-1.5 max-w-2xl text-sm font-medium leading-relaxed text-white/50">{text}</p>}
                    {children}
                </div>
            </div>
        </li>
    );
}

// A pretend server console: the two commands to type and the answers the plugin gives.
function Console({ connected, listening }) {
    const t = useT();
    const line = (prompt, text, tone = "text-white/80") => (
        <p className="whitespace-pre-wrap break-words">
            {prompt ? <span className="select-none text-purple-400">{"> "}</span> : <span className="select-none text-fuchsia-300">quickshop <span className="text-purple-500">|</span> </span>}
            <span className={tone}>{text}</span>
        </p>
    );
    return (
        <div className="mt-4 overflow-hidden rounded-xl border border-white/[0.08] bg-black/50">
            <div className="flex items-center gap-1.5 border-b border-white/[0.06] px-3 py-2" aria-hidden="true">
                <span className="h-2 w-2 rounded-full bg-white/15" />
                <span className="h-2 w-2 rounded-full bg-white/15" />
                <span className="h-2 w-2 rounded-full bg-white/15" />
                <span className="ml-2 font-mono text-[10px] tracking-[0.14em] text-white/30">{t("SERVER CONSOLE")}</span>
            </div>
            <div className="grid gap-1 p-4 font-mono text-xs leading-5">
                {line(true, "/quickshop reload", "text-white")}
                {line(false, "The config has been reloaded.")}
                {line(true, "/quickshop test", "text-white")}
                {connected ? (
                    <div className="qs-swap">{line(false, "Connected to the API successfully.", "text-emerald-300")}</div>
                ) : (
                    <p className={`text-white/35 ${listening ? "qs-caret" : ""}`}>{listening ? t("Waiting for your server") : t("Not listening right now")}</p>
                )}
            </div>
        </div>
    );
}

const TROUBLES = [
    {
        says: "Couldn't connect. Check your shopId and apiKey.",
        fix: msg("The shop ID or the key does not match. Copy the two lines from step 3 again, without extra spaces, save the file and run /quickshop reload."),
    },
    {
        says: "Set shopId and apiKey in the config first.",
        fix: msg("The plugin still reads an empty config. Save the file in plugins/quickshop/, then run /quickshop reload."),
    },
    {
        says: "Error while testing the API. See the console for details.",
        fix: msg("Your server cannot reach quickshop. Some hosts block outgoing connections: allow HTTPS (port 443) out, and read the reason in the server console."),
    },
    {
        says: "Unknown command",
        fix: msg("The plugin did not load. Check that the jar is in plugins/, restart the server and look for quickshop in the startup log. On Velocity the command is /quickshopv."),
    },
];

export default function ConnectServerPage() {
    const t = useT();
    const { toast } = useToast();
    const { data: session, status } = useSession();
    const { id } = useParams();

    const [data, setData] = useState(null);
    const [loadedId, setLoadedId] = useState(null);
    const [error, setError] = useState(null);
    const [attempt, setAttempt] = useState(0);
    const [downloaded, setDownloaded] = useState(false);
    const [freshKey, setFreshKey] = useState(null);
    const [creatingKey, setCreatingKey] = useState(false);
    const [copied, setCopied] = useState(false);
    const [listenFrom, setListenFrom] = useState(0);
    const [listening, setListening] = useState(true);
    const [justConnected, setJustConnected] = useState(false);
    const [checking, setChecking] = useState(false);
    const wasConnected = useRef(null);
    const notify = useRef(null);
    const loading = loadedId !== id;

    const connected = isLive(data);

    useEffect(() => {
        notify.current = () => toast(t("Your server is connected"), t("Paid orders now reach your server by themselves."), { type: "success" });
    }, [toast, t]);

    // Takes a fresh answer from the servers endpoint and celebrates the moment the first poll shows up.
    const apply = useCallback((body) => {
        const now = isLive(body);
        if (wasConnected.current === false && now) {
            setJustConnected(true);
            notify.current?.();
        }
        wasConnected.current = now;
        setData(body);
    }, []);

    useEffect(() => {
        if (status === "unauthenticated") {
            signIn("discord", { callbackUrl: window.location.href });
            return;
        }
        if (status !== "authenticated" || !session?.user?.email || !id) return;
        let active = true;
        fetch(`/api/shops/${encodeURIComponent(id)}/servers`, { cache: "no-store" })
            .then(async (res) => {
                const body = await res.json().catch(() => null);
                if (!active) return;
                if (!res.ok || !body || body.error) {
                    setData(null);
                    setError(res.status === 403 || res.status === 404 ? body?.message || "missing" : "failed");
                } else {
                    apply(body);
                    setError(null);
                }
                setLoadedId(id);
                setListenFrom(Date.now());
                try {
                    setDownloaded(window.localStorage.getItem(downloadedKey(id)) === "1");
                } catch {}
            })
            .catch(() => {
                if (!active) return;
                setError("failed");
                setLoadedId(id);
            });
        return () => {
            active = false;
        };
    }, [status, session?.user?.email, id, attempt, apply]);

    const check = useCallback(async () => {
        try {
            const res = await fetch(`/api/shops/${encodeURIComponent(id)}/servers`, { cache: "no-store" });
            const body = await res.json().catch(() => null);
            if (res.ok && body && !body.error) apply(body);
        } catch {}
    }, [id, apply]);

    // Ask again every few seconds until the plugin polls, only while the tab is in view and for a limited time.
    useEffect(() => {
        if (!data || connected || !listenFrom) return;
        const timer = setInterval(() => {
            const visible = typeof document === "undefined" || document.visibilityState === "visible";
            if (shouldListen({ connected, startedAt: listenFrom, visible })) check();
            else if (visible) setListening(false);
        }, LISTEN_EVERY_MS);
        return () => clearInterval(timer);
    }, [data, connected, listenFrom, check]);

    const listenAgain = async () => {
        setChecking(true);
        setListening(true);
        setListenFrom(Date.now());
        await check();
        setChecking(false);
    };

    const markDownloaded = () => {
        setDownloaded(true);
        try {
            window.localStorage.setItem(downloadedKey(id), "1");
        } catch {}
    };

    const createKey = async () => {
        if (creatingKey) return;
        setCreatingKey(true);
        try {
            const res = await fetch("/api/credentials", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ shop_id: id }),
            });
            const body = await res.json().catch(() => null);
            if (body?.error && typeof body.message === "string") {
                toast(t("Could not create a key"), t.api(body.message), { type: "error" });
                return;
            }
            const credential = createdCredential(body);
            if (!credential) throw new Error("create");
            setFreshKey(credential);
            setCopied(false);
            setData((current) => (current ? { ...current, has_key: true } : current));
            toast(t("Key created"), t("It is already in the config below. Copy the config in the next step."), { type: "success" });
        } catch {
            toast(t("Could not create a key"), t("Please try again."), { type: "error" });
        } finally {
            setCreatingKey(false);
        }
    };

    const config = pluginConfig({ shopId: id, apiKey: freshKey?.value });

    const copyConfig = async () => {
        if (await copyText(config)) {
            setCopied(true);
            toast(t("Copied"), freshKey ? t("Paste it into {path} on your server.", { path: PLUGIN_CONFIG_PATH }) : t("Put your key in place of {placeholder} after pasting.", { placeholder: PLUGIN_KEY_PLACEHOLDER }));
        } else {
            toast(t("Could not copy"), t("Select the lines and copy them by hand."), { type: "error" });
        }
    };

    const copyKey = async () => {
        if (freshKey && (await copyText(freshKey.value))) toast(t("Copied"), t("Key copied to your clipboard."));
        else toast(t("Could not copy"), t("Select the key and copy it by hand."), { type: "error" });
    };

    if (status !== "authenticated") return <RedirectingNotice status={status} />;

    const progress = connectProgress({ downloaded, hasKey: data?.has_key === true, freshKey: Boolean(freshKey), copied, connected });
    const stepState = (key) => (progress.done[key] ? "done" : progress.current === key ? "current" : "todo");
    const lastSeen = data?.shop?.last_plugin_at ?? null;
    const stale = !connected && isStale(lastSeen);
    const heroState = connected ? "connected" : stale ? "stale" : listening ? "listening" : "paused";
    const server = (data?.servers ?? []).filter((item) => item.last_seen_at).sort((a, b) => b.last_seen_at - a.last_seen_at)[0] ?? null;
    const facts = server
        ? [server.platform, server.version ? `v${server.version}` : null, server.players != null ? t("{count} online", { count: server.max_players ? `${server.players}/${server.max_players}` : server.players }) : null].filter(Boolean)
        : [];

    const hero = {
        listening: { title: t("Waiting for your server"), text: t("Follow the steps below. This page notices your server by itself, a few seconds after it connects.") },
        paused: { title: t("Stopped listening for now"), text: t("Nothing has connected in a while, so this page stopped asking. Finish the steps, then check again.") },
        connected: { title: t("Your server is connected"), text: t("Paid orders now reach your server by themselves, even while you are offline.") },
        stale: { title: t("Your server was connected before"), text: t("It was last seen {ago}. Start the server again, or go through the steps once more.", { ago: lastSeen ? agoText(t, lastSeen) : "" }) },
    }[heroState];

    return (
        <main className={pageClass}>
            <div className="mx-auto w-full max-w-3xl">
                <PageHeader
                    back={{ href: `/app/shop/${id}/servers`, label: t("Servers") }}
                    eyebrow={t("CONNECT A SERVER")}
                    title={t("Connect your Minecraft server")}
                    description={t("Your store takes payments, but the items are handed out by a small plugin on your server. Four steps, about five minutes. Nothing is delivered until it is done.")}
                />

                {loading ? (
                    <div className="mt-8 grid gap-3" aria-busy="true">
                        <Skeleton className="h-44 w-full rounded-2xl" />
                        <Skeleton className="h-32 w-full rounded-2xl" />
                        <Skeleton className="h-32 w-full rounded-2xl" />
                    </div>
                ) : error === "failed" ? (
                    <div className="mt-8">
                        <ErrorState title={t("This page could not be loaded")} text={t("Check your connection and try again.")} onRetry={() => { setLoadedId(null); setAttempt((value) => value + 1); }} />
                    </div>
                ) : error ? (
                    <div className="mt-8">
                        <EmptyState icon={faServer} title={error === "missing" ? t("This shop does not exist, or it belongs to another account.") : t.api(error)} />
                    </div>
                ) : (
                    <div className="mt-8 flex flex-col gap-4">
                        <section
                            aria-live="polite"
                            className={`qs-rise rounded-2xl border qs-surface p-5 transition-colors duration-500 sm:p-8 ${heroState === "connected" ? "border-emerald-400/30" : "border-white/[0.08]"}`}
                        >
                            <LinkVisual state={heroState === "stale" ? (listening ? "listening" : "paused") : heroState} />
                            <div className="mt-6 flex flex-col items-center text-center">
                                {heroState === "connected" && justConnected && <SuccessMark className="mb-4 h-12 w-12" />}
                                <h2 className="text-lg font-semibold tracking-[-0.01em] text-white sm:text-xl">{hero.title}</h2>
                                <p className="mt-1.5 max-w-lg text-sm font-medium text-white/50">{hero.text}</p>
                                {facts.length > 0 && heroState === "connected" && (
                                    <p className="mt-3 flex flex-wrap justify-center gap-2">
                                        {facts.map((fact) => (
                                            <Badge key={fact} tone="success">{fact}</Badge>
                                        ))}
                                    </p>
                                )}
                                {!connected && (
                                    <p className="mt-4 font-mono text-[11px] tracking-[0.12em] text-white/35">
                                        {t("{count} OF {total} DONE", { count: progress.count, total: progress.total })}
                                    </p>
                                )}
                                {!connected && !listening && (
                                    <button type="button" onClick={listenAgain} disabled={checking} className={`${secondaryButton} mt-4`}>
                                        {checking ? <span className="loader-sm" aria-hidden="true" /> : <FontAwesomeIcon icon={faRotateRight} className="text-xs" aria-hidden="true" />}
                                        {t("Check again")}
                                    </button>
                                )}
                                {connected && (
                                    <div className="mt-5 flex flex-wrap justify-center gap-2">
                                        <Link href={`/shop/${id}`} target="_blank" rel="noopener noreferrer" className={primaryButton}>
                                            <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-xs" aria-hidden="true" />
                                            {t("Open your store")}
                                        </Link>
                                        <Link href={`/app/shop/${id}`} className={secondaryButton}>
                                            {t("Back to the shop")}
                                        </Link>
                                    </div>
                                )}
                            </div>
                        </section>

                        {connected && (
                            <Link
                                href={`/app/shop/${id}/vouchers`}
                                className={`qs-rise group flex items-center gap-4 rounded-2xl border border-white/[0.08] qs-surface p-4 transition-colors duration-200 hover:border-purple-500/40 sm:p-5 ${focusRing}`}
                                style={{ "--i": 1 }}
                            >
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-500/10 text-purple-300" aria-hidden="true">
                                    <FontAwesomeIcon icon={faTicket} />
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="block text-sm font-bold text-white">{t("Try a delivery without paying")}</span>
                                    <span className="mt-0.5 block text-xs font-medium text-white/45">
                                        {t("Make a voucher for one of your products and redeem it on your store with your own nickname. The plugin hands it out like a paid order.")}
                                    </span>
                                </span>
                                <FontAwesomeIcon icon={faArrowRight} className="text-xs text-white/40 transition-transform duration-300 group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
                            </Link>
                        )}

                        <ol className="flex flex-col gap-3" aria-label={t("Steps to connect your server")}>
                            <StepCard
                                number={1}
                                index={2}
                                state={stepState("download")}
                                title={t("Download the plugin")}
                                text={t("One jar for Spigot and Paper 1.8.8 or newer, Folia 1.20.1 or newer, and Velocity. Put it in the plugins folder and start the server once, so it writes its config.")}
                            >
                                <div className="mt-4 rounded-xl border border-white/[0.06] bg-black/30 p-3 font-mono text-xs leading-6 text-white/55" aria-hidden="true">
                                    <p>{t("your-server")}/</p>
                                    <p className="pl-3">└ plugins/</p>
                                    <p className="pl-8 text-purple-300">├ quickshop.jar <span className="text-white/30">{t("drop it here")}</span></p>
                                    <p className="pl-8">└ quickshop/config.yml <span className="text-white/30">{t("appears after the first start")}</span></p>
                                </div>
                                <div className="mt-4 flex flex-wrap items-center gap-2">
                                    <a href={PLUGIN_RELEASES_URL} target="_blank" rel="noopener noreferrer" onClick={markDownloaded} className={stepState("download") === "current" ? primaryButton : secondaryButton}>
                                        <FontAwesomeIcon icon={faDownload} className="text-xs" aria-hidden="true" />
                                        {t("Download the plugin")}
                                    </a>
                                    {!progress.done.download && (
                                        <button type="button" onClick={markDownloaded} className={smallButton}>
                                            {t("I already have it")}
                                        </button>
                                    )}
                                </div>
                            </StepCard>

                            <StepCard
                                number={2}
                                index={3}
                                state={stepState("key")}
                                title={t("Create an API key")}
                                text={t("The key lets your server collect the orders of this shop, and works only for it. It is shown in full once, so keep this page open until the config is saved.")}
                            >
                                {freshKey ? (
                                    <div className="qs-swap mt-4 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3 sm:p-4" role="status">
                                        <p className="text-xs font-semibold text-emerald-300">{t("Your new key. It is already filled in below.")}</p>
                                        <div className="mt-2 flex items-center gap-2">
                                            <code className="min-w-0 flex-1 break-all font-mono text-xs text-white">{freshKey.value}</code>
                                            <button type="button" onClick={copyKey} className={smallButton}>
                                                <FontAwesomeIcon icon={faCopy} aria-hidden="true" />
                                                {t("Copy")}
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <>
                                        {data?.has_key && (
                                            <p className="mt-3 text-xs font-medium text-white/45">
                                                {t("This shop already has a key. Keys are hidden once created, so if yours is not at hand, create a new one.")}
                                            </p>
                                        )}
                                        <div className="mt-4 flex flex-wrap items-center gap-3">
                                            <button type="button" onClick={createKey} disabled={creatingKey} className={stepState("key") === "current" ? primaryButton : secondaryButton}>
                                                {creatingKey ? <span className="loader-sm" aria-hidden="true" /> : <FontAwesomeIcon icon={faKey} className="text-xs" aria-hidden="true" />}
                                                {creatingKey ? t("Creating...") : data?.has_key ? t("Create a new key") : t("Create a key for this shop")}
                                            </button>
                                            <Link href="/app/account" className={textLink}>
                                                {t("Manage keys")}
                                            </Link>
                                        </div>
                                    </>
                                )}
                            </StepCard>

                            <StepCard
                                number={3}
                                index={4}
                                state={stepState("config")}
                                title={t("Paste it into the config")}
                                text={t("Open {path} on your server and replace these two lines. Leave the rest as it is.", { path: PLUGIN_CONFIG_PATH })}
                            >
                                <div className="mt-4 overflow-hidden rounded-xl border border-white/[0.08] bg-black/50">
                                    <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] py-1.5 pl-3 pr-1.5">
                                        <span className="truncate font-mono text-[11px] text-white/40">{PLUGIN_CONFIG_PATH}</span>
                                        <button type="button" onClick={copyConfig} className={smallButton}>
                                            <FontAwesomeIcon icon={copied ? faCheck : faCopy} aria-hidden="true" />
                                            {copied ? t("Copied") : t("Copy")}
                                        </button>
                                    </div>
                                    <pre className="overflow-x-auto p-4 font-mono text-xs leading-6">
                                        <span className="text-purple-300">shopId</span>
                                        <span className="text-white/40">: </span>
                                        <span className="text-emerald-300">{`'${id}'`}</span>
                                        {"\n"}
                                        <span className="text-purple-300">apiKey</span>
                                        <span className="text-white/40">: </span>
                                        {freshKey ? (
                                            <span className="text-emerald-300">{`'${freshKey.value}'`}</span>
                                        ) : (
                                            <span className="rounded bg-amber-400/10 px-1 text-amber-300">{`'${PLUGIN_KEY_PLACEHOLDER}'`}</span>
                                        )}
                                    </pre>
                                </div>
                                {!freshKey && (
                                    <p className="mt-2 text-xs font-medium text-amber-300/80">
                                        {t("Put your key in place of {placeholder}, or create one in step 2 and it is filled in here.", { placeholder: PLUGIN_KEY_PLACEHOLDER })}
                                    </p>
                                )}
                                <p className="mt-3 flex items-start gap-2 text-xs font-medium text-white/40">
                                    <FontAwesomeIcon icon={faLayerGroup} className="mt-0.5 shrink-0 text-[10px]" aria-hidden="true" />
                                    <span>
                                        {t("Running a proxy network? Put the jar on every backend server and set serverInternalIp on each, exactly as on its {modes}. One server needs nothing more.", {
                                            modes: (
                                                <Link href={`/app/shop/${id}/categories`} className="font-bold text-purple-400 underline-offset-4 hover:text-white hover:underline">
                                                    {t("server mode")}
                                                </Link>
                                            ),
                                        })}
                                    </span>
                                </p>
                            </StepCard>

                            <StepCard
                                number={4}
                                index={5}
                                state={stepState("test")}
                                title={t("Reload and test")}
                                text={t("Run these in game or in the server console. On Velocity the command is /quickshopv.")}
                            >
                                <Console connected={connected} listening={heroState === "listening"} />
                                <details className="group mt-4 rounded-xl border border-white/[0.08] bg-white/[0.02]">
                                    <summary className={`flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-white/70 hover:text-white ${focusRing}`}>
                                        {t("Something else showed up?")}
                                        <FontAwesomeIcon icon={faArrowRight} className="text-[10px] transition-transform duration-200 group-open:rotate-90 motion-reduce:transition-none" aria-hidden="true" />
                                    </summary>
                                    <dl className="grid gap-3 px-4 pb-4">
                                        {TROUBLES.map((item) => (
                                            <div key={item.says}>
                                                <dt className="font-mono text-xs text-red-300/90">{item.says}</dt>
                                                <dd className="mt-1 text-xs font-medium leading-5 text-white/50">{t(item.fix)}</dd>
                                            </div>
                                        ))}
                                    </dl>
                                </details>
                            </StepCard>
                        </ol>

                        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                            <Link href="/docs#install-plugin" className={textLink}>
                                {t("Full plugin guide")}
                                <FontAwesomeIcon icon={faArrowRight} className="text-[10px]" aria-hidden="true" />
                            </Link>
                            <Link href={`/app/shop/${id}/servers`} className={textLink}>
                                {t("See every server and its last heartbeat")}
                            </Link>
                        </div>
                    </div>
                )}
            </div>
        </main>
    );
}
