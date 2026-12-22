"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSession, signIn } from "next-auth/react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBagShopping, faChevronRight, faNetworkWired, faServer, faShop, faTriangleExclamation } from "@fortawesome/free-solid-svg-icons";
import { RowSkeleton } from "@/components/Skeleton";
import { useT } from "@/components/i18n/I18nProvider";
import { UpgradePrompt, isPlanDenial } from "@/components/dash/UpgradePrompt";
import { agoText } from "@/components/dash/ServerStatus";
import { Badge, EmptyState, ErrorState, ItemSlot, PageHeader, RedirectingNotice, StatCard, labelClass, pageClass, primaryButton, textLink } from "@/components/dash/ui";
import { formatMoney } from "@/lib/currencies";

const money = (lines) => (lines?.length ? lines.map((line) => formatMoney(line.amount, line.currency)).join(", ") : null);

function StoreRow({ store, index }) {
    const t = useT();
    const servers = store.servers;
    const known = servers.online + servers.stale + servers.offline;
    return (
        <li style={{ "--i": index }} className="qs-rise min-w-0">
            <div className="flex flex-col gap-4 px-4 py-4 sm:px-5 lg:flex-row lg:items-center">
                <Link href={`/app/shop/${store.id}`} className="group flex min-w-0 flex-1 items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-purple-500/60">
                    <ItemSlot src={store.logo} icon={faShop} size="sm" />
                    <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-white group-hover:underline">{store.name}</span>
                        <span className="mt-0.5 block text-xs text-white/40">
                            {store.last_plugin_at ? t("Plugin last seen {ago}", { ago: agoText(t, store.last_plugin_at) }) : t("No plugin has connected yet")}
                        </span>
                    </span>
                </Link>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:w-[34rem] lg:shrink-0">
                    <div className="min-w-0">
                        <p className={labelClass}>{t("REVENUE")}</p>
                        <p className="mt-1 truncate text-sm font-semibold tabular-nums text-white">{money(store.revenue) ?? formatMoney(0, store.currency)}</p>
                    </div>
                    <div>
                        <p className={labelClass}>{t("ORDERS")}</p>
                        <p className="mt-1 text-sm font-semibold tabular-nums text-white">{store.orders}</p>
                    </div>
                    <Link href={`/app/shop/${store.id}/orders`} className="min-w-0 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-purple-500/60">
                        <p className={labelClass}>{t("DELIVERIES")}</p>
                        <p className="mt-1 flex flex-wrap gap-1">
                            {store.pending === 0 && store.failed === 0 && <span className="text-sm font-semibold text-white/50">{t("All done")}</span>}
                            {store.pending > 0 && <Badge tone="warning">{t.n(store.pending, "{count} waiting", "{count} waiting")}</Badge>}
                            {store.failed > 0 && <Badge tone="danger">{t.n(store.failed, "{count} failed", "{count} failed")}</Badge>}
                        </p>
                    </Link>
                    <Link href={`/app/shop/${store.id}/servers`} className="min-w-0 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-purple-500/60">
                        <p className={labelClass}>{t("SERVERS")}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-1 text-sm font-semibold text-white">
                            {known === 0 ? (
                                <span className="text-white/50">{t("None seen")}</span>
                            ) : (
                                <>
                                    <Badge tone={servers.online ? "success" : "muted"}>{t("{count} online", { count: servers.online })}</Badge>
                                    {servers.stale > 0 && <Badge tone="warning">{t("{count} not polling", { count: servers.stale })}</Badge>}
                                    {servers.offline > 0 && <Badge tone="danger">{t("{count} offline", { count: servers.offline })}</Badge>}
                                </>
                            )}
                        </p>
                    </Link>
                </div>
                <Link href={`/app/shop/${store.id}`} aria-label={t("Open {name}", { name: store.name })} className="hidden shrink-0 rounded-md p-1 text-white/25 outline-none hover:text-white/60 focus-visible:ring-2 focus-visible:ring-purple-500/60 lg:block">
                    <FontAwesomeIcon icon={faChevronRight} className="text-[10px]" aria-hidden="true" />
                </Link>
            </div>
        </li>
    );
}

export default function NetworkPage() {
    const t = useT();
    const { data: session, status } = useSession();
    const [data, setData] = useState(null);
    const [denial, setDenial] = useState(null);
    const [loaded, setLoaded] = useState(false);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (status === "unauthenticated") {
            signIn("discord", { callbackUrl: window.location.href });
            return;
        }
        if (status !== "authenticated" || !session?.user?.email) return;
        let active = true;
        fetch("/api/network", { cache: "no-store" })
            .then(async (res) => {
                const body = await res.json().catch(() => null);
                if (!active) return;
                if (isPlanDenial(body)) {
                    setDenial(body);
                    setData(null);
                    setFailed(false);
                } else if (!res.ok || !body || body.error) {
                    setFailed(true);
                } else {
                    setData(body);
                    setDenial(null);
                    setFailed(false);
                }
                setLoaded(true);
            })
            .catch(() => {
                if (!active) return;
                setFailed(true);
                setLoaded(true);
            });
        return () => {
            active = false;
        };
    }, [status, session?.user?.email, attempt]);

    const retry = useCallback(() => {
        setLoaded(false);
        setAttempt((value) => value + 1);
    }, []);

    if (status === "unauthenticated") return <RedirectingNotice status={status} />;

    const totals = data?.totals;
    const serversKnown = totals ? totals.online + totals.stale + totals.offline : 0;

    return (
        <main className={pageClass}>
            <div className="mx-auto w-full max-w-5xl">
                <PageHeader
                    eyebrow={t("NETWORK")}
                    title={t("Network overview")}
                    description={t("All your stores side by side: sales over the last {days} days, deliveries that need a look, and whether each store's servers are polling.", { days: data?.days ?? 30 })}
                />

                {!loaded ? (
                    <div className="mt-8 grid gap-2" aria-busy="true">
                        <div className="skeleton mb-4 h-24 w-full rounded-2xl" />
                        <RowSkeleton />
                        <RowSkeleton />
                    </div>
                ) : denial ? (
                    <UpgradePrompt denial={denial} className="mt-8" />
                ) : failed ? (
                    <div className="mt-8">
                        <ErrorState title={t("The overview could not be loaded")} text={t("Check your connection and try again.")} onRetry={retry} />
                    </div>
                ) : data.stores.length === 0 ? (
                    <div className="mt-8">
                        <EmptyState
                            icon={faNetworkWired}
                            title={t("No stores yet")}
                            text={t("Stores you own show up here.")}
                            action={
                                <Link href="/app/new" className={primaryButton}>
                                    {t("Create a store")}
                                </Link>
                            }
                        />
                    </div>
                ) : (
                    <>
                        <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
                            <StatCard index={0} label={t("REVENUE, {days} DAYS", { days: data.days })} value={money(totals.revenue) ?? formatMoney(0, data.stores[0].currency)} />
                            <StatCard index={1} label={t("ORDERS, {days} DAYS", { days: data.days })} icon={faBagShopping} value={totals.orders} />
                            <StatCard
                                index={2}
                                label={t("DELIVERIES")}
                                icon={totals.failed ? faTriangleExclamation : faBagShopping}
                                value={totals.pending + totals.failed}
                                hint={totals.failed ? t.n(totals.failed, "{count} failed", "{count} failed") : t("Waiting for the plugin")}
                            />
                            <StatCard
                                index={3}
                                label={t("SERVERS ONLINE")}
                                icon={faServer}
                                value={serversKnown ? `${totals.online} / ${serversKnown}` : "-"}
                                hint={totals.offline ? t("{count} offline", { count: totals.offline }) : null}
                            />
                        </div>

                        <p className={`mt-8 ${labelClass}`}>{t.n(data.stores.length, "{count} store", "{count} stores")}</p>
                        <ul className="mt-3 divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.08] qs-surface">
                            {data.stores.map((store, index) => (
                                <StoreRow key={store.id} store={store} index={index} />
                            ))}
                        </ul>
                        <p className="mt-4 text-xs font-medium text-white/35">
                            {t("Revenue counts paid orders that were not refunded. Each store keeps its own currency.")}{" "}
                            <Link href="/app" className={textLink}>
                                {t("All stores")}
                            </Link>
                        </p>
                    </>
                )}
            </div>
        </main>
    );
}
