"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useSession, signIn } from "next-auth/react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faLayerGroup, faPlug, faServer, faTrash, faUsers } from "@fortawesome/free-solid-svg-icons";
import { RowSkeleton } from "@/components/Skeleton";
import { useT } from "@/components/i18n/I18nProvider";
import { usePopup } from "@/components/PopUpContext";
import { useToast } from "@/components/ToastContext";
import { HealthBadge, agoText } from "@/components/dash/ServerStatus";
import { escapeHtml } from "@/lib/utils";
import { Badge, EmptyState, ErrorState, PageHeader, Panel, RedirectingNotice, labelClass, pageClass, primaryButton, secondaryButton, textLink } from "@/components/dash/ui";

function Fact({ label, children }) {
    return (
        <div className="min-w-0">
            <p className={labelClass}>{label}</p>
            <p className="mt-1 truncate text-sm font-semibold text-white">{children}</p>
        </div>
    );
}

function ServerCard({ server, shopId, index, onRemove, removing }) {
    const t = useT();
    // Only a server that has not polled for five minutes: a running plugin would come straight back.
    const removable = Boolean(onRemove) && Boolean(server.last_seen_at) && server.health !== "online";
    const players = server.players != null ? (server.max_players ? `${server.players} / ${server.max_players}` : String(server.players)) : null;
    return (
        <li style={{ "--i": index }} className={`qs-rise rounded-2xl border qs-surface p-5 sm:p-6 ${server.failed > 0 ? "border-red-500/30" : "border-white/[0.08]"}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="flex min-w-0 flex-wrap items-center gap-2">
                        <span className="min-w-0 break-all font-mono text-sm font-bold text-white">{server.address || t("No address")}</span>
                        <HealthBadge health={server.health} />
                    </p>
                    <p className="mt-1 text-xs font-medium text-white/40">
                        {server.address
                            ? server.last_seen_at
                                ? t("Last heartbeat {ago}", { ago: agoText(t, server.last_seen_at) })
                                : t("No plugin with serverInternalIp: {address} has polled yet.", { address: server.address })
                            : t("A plugin without serverInternalIp. It delivers orders of every mode without an address.")}
                    </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {(server.pending > 0 || server.failed > 0) && (
                        <Link href={`/app/shop/${shopId}/orders`} className="flex flex-wrap gap-1.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/60">
                            {server.pending > 0 && <Badge tone="warning">{t.n(server.pending, "{count} waiting", "{count} waiting")}</Badge>}
                            {server.failed > 0 && <Badge tone="danger">{t.n(server.failed, "{count} failed", "{count} failed")}</Badge>}
                        </Link>
                    )}
                    {removable && (
                        <button type="button" onClick={() => onRemove(server)} disabled={removing} className={secondaryButton}>
                            {removing ? <span className="loader-sm" aria-hidden="true" /> : <FontAwesomeIcon icon={faTrash} className="text-xs" aria-hidden="true" />}
                            {t("Remove")}
                        </button>
                    )}
                </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
                <Fact label={t("PLAYERS")}>
                    {players ? (
                        <span className="inline-flex items-center gap-1.5">
                            <FontAwesomeIcon icon={faUsers} className="text-[10px] text-white/30" aria-hidden="true" />
                            {players}
                        </span>
                    ) : (
                        <span className="text-white/35">{t("not reported")}</span>
                    )}
                </Fact>
                <Fact label={t("PLATFORM")}>{server.platform || <span className="text-white/35">{t("not reported")}</span>}</Fact>
                <Fact label={t("PLUGIN")}>{server.version ? `v${server.version}` : <span className="text-white/35">{t("not reported")}</span>}</Fact>
                <Fact label={t("FIRST SEEN")}>{server.first_seen_at ? agoText(t, server.first_seen_at) : <span className="text-white/35">-</span>}</Fact>
            </div>

            <div className="mt-5 border-t border-white/[0.06] pt-4">
                <p className={labelClass}>{t("MODES ROUTED HERE")}</p>
                {server.modes.length > 0 ? (
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                        {server.modes.map((mode) => (
                            <li key={mode.id}>
                                <Badge tone="free">
                                    <FontAwesomeIcon icon={faLayerGroup} className="text-[9px]" aria-hidden="true" />
                                    {mode.name}
                                </Badge>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="mt-2 text-xs font-medium text-white/40">
                        {server.address
                            ? t("No mode uses this address. Orders only come here if a mode does.")
                            : t("Products without a mode, and modes without an address.")}
                    </p>
                )}
            </div>
        </li>
    );
}

export default function ServersPage() {
    const t = useT();
    const { data: session, status } = useSession();
    const { id } = useParams();
    const [data, setData] = useState(null);
    const [loadedId, setLoadedId] = useState(null);
    const [error, setError] = useState(null);
    const [attempt, setAttempt] = useState(0);
    const [removing, setRemoving] = useState(null);
    const { showPopup } = usePopup();
    const { toast } = useToast();
    const loading = loadedId !== id;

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
                    setData(body);
                    setError(null);
                }
                setLoadedId(id);
            })
            .catch(() => {
                if (!active) return;
                setError("failed");
                setLoadedId(id);
            });
        return () => {
            active = false;
        };
    }, [status, session?.user?.email, id, attempt]);

    const retry = useCallback(() => {
        setLoadedId(null);
        setAttempt((value) => value + 1);
    }, []);

    const removeServer = (server) => {
        const run = async () => {
            const key = server.address ?? "";
            setRemoving(key);
            try {
                const res = await fetch(`/api/shops/${encodeURIComponent(id)}/servers`, {
                    method: "DELETE",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ address: key }),
                });
                const body = await res.json().catch(() => null);
                if (!res.ok || !body || body.error) {
                    toast(t("Could not remove the server"), t.api(body?.message, "Please try again."), { type: "error" });
                } else {
                    toast(t("Server removed"), t("If its plugin polls again, it shows up here again."), { type: "success" });
                }
            } catch {
                toast(t("Could not remove the server"), t("Please try again."), { type: "error" });
            }
            setRemoving(null);
            // Reloads the list in place.
            setAttempt((value) => value + 1);
        };
        showPopup(
            t("Remove {server} from the list?", { server: escapeHtml(server.address || t("No address")) }),
            server.modes.length > 0
                ? t("Its plugin has not polled for a while. This clears its heartbeat; the address stays listed while a mode uses it. Modes and orders do not change.")
                : t("Its plugin has not polled for a while. This removes it from the list. Modes and orders do not change, and if the plugin polls again, the server shows up again."),
            null,
            null,
            run,
            t("Remove"),
            t("Cancel"),
            true
        );
    };

    if (status === "unauthenticated") return <RedirectingNotice status={status} />;

    const servers = data?.servers ?? [];
    const nothingYet = data && !data.shop.last_plugin_at && servers.every((server) => server.health === "never");
    const anyServer = data && !servers.some((server) => !server.address) && (data.any_server.pending > 0 || data.any_server.failed > 0);
    const limit = data?.limit;

    return (
        <main className={pageClass}>
            <div className="mx-auto w-full max-w-4xl">
                <PageHeader
                    back={{ href: `/app/shop/${id}`, label: t("Shop") }}
                    eyebrow={t("SERVERS")}
                    title={data?.shop?.name || t("Servers")}
                    description={t("Every game server this shop delivers to: its modes, whether its plugin is polling, and the deliveries waiting for it. A server shows up here once its plugin polls.")}
                    actions={
                        <>
                            <Link href={`/app/shop/${id}/categories`} className={secondaryButton}>
                                <FontAwesomeIcon icon={faLayerGroup} className="text-xs" aria-hidden="true" />
                                {t("Server modes")}
                            </Link>
                            {data && !nothingYet && (
                                <Link href={`/app/shop/${id}/servers/connect`} className={secondaryButton}>
                                    <FontAwesomeIcon icon={faPlug} className="text-xs" aria-hidden="true" />
                                    {t("Connect a server")}
                                </Link>
                            )}
                        </>
                    }
                />

                {loading ? (
                    <div className="mt-8 grid gap-2" aria-busy="true">
                        <RowSkeleton />
                        <RowSkeleton />
                    </div>
                ) : error === "failed" ? (
                    <div className="mt-8">
                        <ErrorState title={t("Servers could not be loaded")} text={t("Check your connection and try again.")} onRetry={retry} />
                    </div>
                ) : error ? (
                    <div className="mt-8">
                        <EmptyState icon={faServer} title={error === "missing" ? t("This shop does not exist, or it belongs to another account.") : t.api(error)} />
                    </div>
                ) : (
                    <div className="mt-8 flex flex-col gap-4">
                        {limit && limit.max != null && (
                            <p className="text-xs font-medium text-white/40">
                                {t("{used} of {max} servers in your plan", { used: limit.used, max: limit.max })}
                            </p>
                        )}

                        {nothingYet && (
                            <Panel tone="accent" label={t("CONNECT A SERVER")} title={t("No plugin has polled for this shop yet")}>
                                <ol className="mt-4 flex flex-col gap-3 text-sm font-medium text-white/55">
                                    <li className="flex gap-3">
                                        <span className="font-mono text-xs text-purple-400" aria-hidden="true">01</span>
                                        {t("Install the quickshop plugin on your server (Spigot, Paper, Folia or Velocity).")}
                                    </li>
                                    <li className="flex gap-3">
                                        <span className="font-mono text-xs text-purple-400" aria-hidden="true">02</span>
                                        {t("Put this shop's ID and an API key in plugins/quickshop/config.yml. On a network, set serverInternalIp to the address of the mode it serves.")}
                                    </li>
                                    <li className="flex gap-3">
                                        <span className="font-mono text-xs text-purple-400" aria-hidden="true">03</span>
                                        {t("Run /quickshop reload, then /quickshop test. The server appears here within a minute.")}
                                    </li>
                                </ol>
                                <div className="mt-5 flex flex-wrap gap-2">
                                    <Link href={`/app/shop/${id}/servers/connect`} className={primaryButton}>
                                        <FontAwesomeIcon icon={faPlug} className="text-xs" aria-hidden="true" />
                                        {t("Start the guide")}
                                    </Link>
                                    <Link href="/docs#install-plugin" className={secondaryButton}>
                                        {t("Plugin guide")}
                                    </Link>
                                </div>
                            </Panel>
                        )}

                        {servers.length === 0 && !nothingYet && (
                            <EmptyState
                                icon={faServer}
                                title={t("No servers yet")}
                                text={t("The plugin is connected, but no mode has an address. One server for the whole shop needs nothing more.")}
                            />
                        )}

                        {servers.length > 0 && (
                            <ul className="flex flex-col gap-3">
                                {servers.map((server, index) => (
                                    <ServerCard
                                        key={server.address ?? "-"}
                                        server={server}
                                        shopId={id}
                                        index={index}
                                        onRemove={data.can_remove ? removeServer : null}
                                        removing={removing === (server.address ?? "")}
                                    />
                                ))}
                            </ul>
                        )}

                        {anyServer && (
                            <div className="rounded-2xl border border-amber-400/30 qs-surface p-5 sm:p-6">
                                <p className="font-mono text-[10px] tracking-[0.14em] text-amber-300/80">{t("WAITING FOR ANY SERVER")}</p>
                                <p className="mt-3 text-sm font-medium text-white/55">
                                    {t("Orders without a server address go to any plugin of this shop, but none without serverInternalIp has polled. {pending} waiting, {failed} failed.", {
                                        pending: data.any_server.pending,
                                        failed: data.any_server.failed,
                                    })}
                                </p>
                            </div>
                        )}

                        {data.unrouted_modes.length > 0 && servers.some((server) => server.address) && (
                            <p className="text-xs font-medium text-white/40">
                                {t("Modes without an address, delivered by any server: {modes}", { modes: data.unrouted_modes.map((mode) => mode.name).join(", ") })}
                            </p>
                        )}

                        <Link href={`/app/shop/${id}/setup`} className={textLink}>
                            {t("Plugin setup and API keys")}
                            <FontAwesomeIcon icon={faArrowRight} className="text-[10px]" aria-hidden="true" />
                        </Link>
                    </div>
                )}
            </div>
        </main>
    );
}
