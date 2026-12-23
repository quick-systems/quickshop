"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useSession, signIn } from "next-auth/react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faLock, faTriangleExclamation, faGear, faArrowUpRightFromSquare, faCalendarDays, faClock, faDownload, faArrowRight, faBoxOpen, faLayerGroup, faTags, faTicket, faUsers, faBullhorn, faChartColumn, faPlug, faServer } from "@fortawesome/free-solid-svg-icons";
import Dialog from "@/components/Dialog";
import { ShopHomeSkeleton } from "@/components/Skeleton";
import LogoUpload from "@/components/LogoUpload";
import { useToast } from "@/components/ToastContext";
import CountUp from "@/components/CountUp";
import SalesChart from "@/components/charts/SalesChart";
import { CURRENCIES } from "@/lib/currencies";
import { ANALYTICS_DAYS, ANALYTICS_RANGES } from "@/lib/config";
import { rangeOptions, salesSummary } from "@/lib/analytics-view";
import { Badge, ErrorState, Panel, RedirectingNotice, StatCard, TrendPill, focusRing, labelClass, pageClass, primaryButton, secondaryButton, segmentClass, segmentGroup, textLink } from "@/components/dash/ui";
import { SetupChecklist } from "@/components/dash/flow";
import { Skeleton } from "@/components/Skeleton";
import { useT } from "@/components/i18n/I18nProvider";
import { PLUGIN_RELEASES_URL, setupComplete, shopSetupSteps } from "@/lib/server-connect";

function Money({ amount, currency }) {
  const meta = CURRENCIES.find((c) => c.code === currency) ?? { symbol: currency || "", symbolBefore: false };
  const decimals = currency === "JPY" ? 0 : 2;
  return (
    <>
      {meta.symbolBefore ? meta.symbol : null}
      <CountUp value={Number(amount) || 0} decimals={decimals} />
      {meta.symbolBefore ? null : ` ${meta.symbol}`}
    </>
  );
}

export default function ShopPage() {
    const { data: session, status } = useSession();
    const { id } = useParams();
    const router = useRouter();
    const { toast } = useToast();
    const t = useT();

    const [shop, setShop] = useState(null);
    const [sales, setSales] = useState(null);
    const [salesDays, setSalesDays] = useState(30);
    const [salesState, setSalesState] = useState("loading");
    const [salesAttempt, setSalesAttempt] = useState(0);
    const [loadedId, setLoadedId] = useState(null);
    const loading = loadedId !== id;
    const [onboardingCompleted, setOnboardingCompleted] = useState(false);
    const [notFound, setNotFound] = useState(false);
    const [loadFailed, setLoadFailed] = useState(false);
    const [savingLogo, setSavingLogo] = useState(false);

    const [logoError, setLogoError] = useState(false);
    const [shopLogo, setShopLogo] = useState("");
    const [logoPopupShown, setLogoPopupShown] = useState(false);
    // undefined while the owner's Stripe status loads; null when it does not apply here; else whether it can take payments.
    const [stripe, setStripe] = useState(undefined);

    useEffect(() => {
        if (status === "unauthenticated") {
            signIn("discord", { callbackUrl: window.location.href });
        }
    }, [status]);

    const fetchShop = useCallback((signal) => {
        if (!id || !session?.user?.email) return;

        fetch(`/api/shops/${id}`, { signal, cache: "no-store" })
            .then(async (res) => {
                const data = await res.json().catch(() => null);
                if (signal?.aborted) return;
                if (res.status === 404) {
                    setNotFound(true);
                } else if (!res.ok || !data || data.error || !data.shop) {
                    throw new Error("shop");
                } else {
                    setNotFound(false);
                    setLoadFailed(false);
                    setShop(data.shop);
                    setOnboardingCompleted(data.shop.onboarding_completed);
                    setShopLogo(data.shop.logo || "");
                    setLogoError(false);
                }
                setLoadedId(id);
            })
            .catch(() => {
                if (signal?.aborted) return;
                setLoadFailed(true);
                setLoadedId(id);
            });
    }, [id, session?.user?.email]);

    useEffect(() => {
        if (status === "loading") return;
        if (status === "authenticated" && session?.user?.email) {
            const controller = new AbortController();
            fetchShop(controller.signal);
            return () => controller.abort();
        }
    }, [status, session?.user?.email, fetchShop]);

    useEffect(() => {
        if (!id || status !== "authenticated" || !session?.user?.email) return;

        const controller = new AbortController();
        fetch(`/api/shops/${id}/sales?days=${salesDays}`, { signal: controller.signal, cache: "no-store" })
            .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
            .then(({ ok, d }) => {
                if (controller.signal.aborted) return;
                if (!ok || d.error || !Array.isArray(d.series)) throw new Error("sales");
                setSales(d);
                setSalesState("ready");
            })
            .catch(() => {
                if (!controller.signal.aborted) setSalesState("error");
            });

        return () => controller.abort();
    }, [id, salesDays, salesAttempt, status, session?.user?.email]);

    const pickRange = (range) => {
        if (range === salesDays && salesState === "ready") return;
        setSalesState("loading");
        setSalesDays(range);
    };

    const owned = shop ? shop.owned !== false : null;
    useEffect(() => {
        if (owned === null) return;
        if (!owned) {
            const timer = setTimeout(() => setStripe(null), 0);
            return () => clearTimeout(timer);
        }
        const controller = new AbortController();
        fetch("/api/stripe/status", { signal: controller.signal, cache: "no-store" })
            .then((res) => res.json())
            .then((data) => {
                if (controller.signal.aborted) return;
                setStripe(data?.error || data?.configured === false ? null : Boolean(data?.ready));
            })
            .catch(() => {
                if (!controller.signal.aborted) setStripe(null);
            });
        return () => controller.abort();
    }, [owned]);

    const retrySales = () => {
        setSalesState("loading");
        setSalesAttempt((value) => value + 1);
    };

    useEffect(() => {
        if (!loading && notFound) {
            router.push("/app");
        }
    }, [loading, notFound, router]);

    const retryShop = () => {
        setLoadFailed(false);
        setLoadedId(null);
        fetchShop();
    };

    const submitLogoUpdate = async () => {
        if (savingLogo) return;
        setSavingLogo(true);
        try {
            const res = await fetch(`/api/shops/${shop.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ logo: shopLogo }),
            });
            const data = await res.json().catch(() => null);
            if (!res.ok || !data || data.error) {
                toast(t("Could not update the logo"), t.api(data?.message, "Please try again."), { type: "error" });
            } else {
                setLogoPopupShown(false);
                fetchShop();
            }
        } catch {
            toast(t("Could not update the logo"), t("Please try again."), { type: "error" });
        }
        setSavingLogo(false);
    };

    if (status !== "authenticated" || !session?.user?.email) return <RedirectingNotice status={status} />;

    const productCount = shop?._count?.products;
    const setupSteps = shop ? shopSetupSteps({ onboardingCompleted, productCount, stripe: stripe ?? null, lastPluginAt: shop.last_plugin_at }) : [];
    const setupLeft = setupSteps.filter((step) => !step.done).map((step) => step.key);
    const showSetup = shop && stripe !== undefined && !setupComplete(setupSteps);
    const connectHref = shop ? `/app/shop/${shop.id}/servers/connect` : "";
    const setupItem = {
        created: { title: t("Create your shop") },
        theme: {
            title: t("Pick a theme"),
            text: t("Your store goes live once it has a look. You can change it any time."),
            href: "/app/themes",
            cta: t("Browse themes"),
        },
        product: {
            title: t("Add your first product"),
            text: t("Set a price and the console commands that deliver it."),
            href: shop ? `/app/shop/${shop.id}/products/new` : "",
            cta: t("Add product"),
        },
        stripe: {
            title: t("Connect Stripe"),
            text: t("Payments go straight to your own Stripe account. Until it is connected, the store cannot take payments."),
            href: "/app/wallet",
            cta: t("Connect"),
        },
        server: {
            title: t("Connect your Minecraft server"),
            text: t("Download the plugin, paste a key into its config and run a test. Until then, nothing reaches your players."),
            href: connectHref,
            cta: t("Start the guide"),
        },
    };
    const setupDescription = !onboardingCompleted
        ? t("Your store is not live until you pick a theme.")
        : setupLeft.length === 1 && setupLeft[0] === "server"
          ? t("Almost there. Players can already pay, but their items are handed out by the plugin on your server, so connect it next.")
          : t("Your store is live. A few more steps and players can buy from it.");
    const trend = (change) => (change && (change.percent === null || change.percent === 0) ? { ...change, label: t(change.label) } : change);

    const earnings = shop
        ? [
              { label: t("LAST 24 HOURS"), icon: faClock, amount: shop.earned_today },
              { label: t("LAST 7 DAYS"), icon: faCalendarDays, amount: shop.earned_7d },
              { label: t("LAST 30 DAYS"), icon: faCalendarDays, amount: shop.earned_30d },
          ]
        : [];

    return (
        <>
            <Dialog open={logoPopupShown} onClose={() => setLogoPopupShown(false)} labelledBy="shop-logo-title" className="max-w-sm">
                <h2 id="shop-logo-title" className="text-lg font-bold text-white">{t("Shop logo")}</h2>
                <p className="mt-2 text-sm font-medium text-white/60">{t("Upload an image to use as your shop logo.")}</p>
                <div className="mt-5">
                    <LogoUpload
                        value={shopLogo}
                        onChange={(url) => { setShopLogo(url); setLogoError(false); }}
                        kind="logos"
                        shopId={id}
                        onError={(msg) => toast(t("Upload failed"), msg, { type: "error" })}
                    />
                </div>
                <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <button type="button" onClick={() => setLogoPopupShown(false)} className={secondaryButton}>
                        {t("Cancel")}
                    </button>
                    <button type="button" onClick={submitLogoUpdate} disabled={savingLogo} className={`${primaryButton} qs-press`}>
                        {savingLogo && <span className="loader-sm" aria-hidden="true" />}
                        {savingLogo ? t("Updating...") : t("Update")}
                    </button>
                </div>
            </Dialog>

            <main className={pageClass}>
                {loading && <ShopHomeSkeleton />}
                {!loading && loadFailed && !shop && (
                    <div className="mx-auto w-full max-w-5xl">
                        <ErrorState title={t("This shop could not be loaded")} text={t("Check your connection and try again.")} onRetry={retryShop} />
                    </div>
                )}
                {!loading && shop && (
                    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
                        <section className="qs-rise rounded-2xl border border-white/[0.08] qs-surface p-5 sm:p-7">
                            <div className="flex flex-wrap items-start justify-between gap-4">
                                <div className="flex w-full min-w-0 items-center gap-4 sm:w-auto sm:flex-1">
                                    <button
                                        type="button"
                                        onClick={() => setLogoPopupShown(true)}
                                        title={t("Change logo")}
                                        aria-label={t("Change shop logo")}
                                        className={`qs-slot h-16 w-16 cursor-pointer rounded-xl transition-[filter] duration-200 hover:brightness-125 ${focusRing}`}
                                    >
                                        {!logoError && shopLogo ? (
                                            <Image
                                                unoptimized
                                                width={64}
                                                height={64}
                                                src={`/api/image?url=${encodeURIComponent(shopLogo)}`}
                                                alt={t("shop logo")}
                                                className="h-16 w-16 object-cover"
                                                onError={() => setLogoError(true)}
                                            />
                                        ) : (
                                            <span className="flex h-16 w-16 flex-col items-center justify-center gap-1 text-[10px] font-semibold text-white/40">
                                                <FontAwesomeIcon icon={faTriangleExclamation} />
                                                {t("Not set")}
                                            </span>
                                        )}
                                    </button>
                                    <div className="min-w-0">
                                        <h1 className="break-words text-2xl font-semibold tracking-[-0.02em] text-white sm:text-[28px]">{shop.name}</h1>
                                        <p className="mt-1 truncate font-mono text-xs text-white/35">{shop.id}</p>
                                        {shop.owned === false && (
                                            <Badge tone="muted" className="mt-2">{t("Shared with you")}</Badge>
                                        )}
                                    </div>
                                </div>

                                <div className="flex flex-wrap gap-2">
                                    <Link href={`/app/shop/${shop.id}/setup`} className={secondaryButton}>
                                        <FontAwesomeIcon icon={faGear} className="text-xs" aria-hidden="true" /> {t("Edit")}
                                    </Link>
                                    <Link href={`/shop/${shop.id}`} target="_blank" rel="noopener noreferrer" className={secondaryButton}>
                                        <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-xs" aria-hidden="true" /> {t("View")}
                                    </Link>
                                </div>
                            </div>

                            <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-t border-white/[0.06] pt-6 sm:mt-7">
                                <div>
                                    <p className={labelClass}>{t("TOTAL EARNED")}</p>
                                    <p className="mt-2 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-white sm:text-[28px]">
                                        <Money amount={shop.total_earned} currency={shop.currency} />
                                    </p>
                                </div>
                                <Link href={`/app/shop/${shop.id}/orders`} className={`${textLink} group`}>
                                    {t("See orders")}
                                    <FontAwesomeIcon icon={faArrowRight} className="text-xs transition-transform duration-300 group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
                                </Link>
                            </div>
                        </section>

                        {showSetup && (
                            <SetupChecklist
                                id="shop-setup-title"
                                eyebrow={t("SETUP")}
                                title={t("Get your shop ready")}
                                description={setupDescription}
                                items={setupSteps.map((step) => ({ key: step.key, done: step.done, ...setupItem[step.key] }))}
                                action={
                                    <>
                                        {productCount === 0 && (
                                            <Link href={`/app/shop/${shop.id}/products/import`} className={textLink}>
                                                {t("Moving from Tebex or CraftingStore? Import your packages")}
                                            </Link>
                                        )}
                                        <Link href="/docs#healthy-stripe-account" className={textLink}>{t("Read the seller guide")}</Link>
                                    </>
                                }
                            />
                        )}

                        <section aria-labelledby="sales-title" aria-busy={salesState === "loading"} className="qs-rise rounded-2xl border border-white/[0.08] qs-surface p-5 sm:p-8" style={{ "--i": 1 }}>
                            <div className="flex flex-wrap items-start justify-between gap-4">
                                <div className="min-w-0">
                                    <h2 id="sales-title" className={labelClass}>
                                        {t("SALES, LAST {days} DAYS", { days: salesDays })}
                                    </h2>
                                    {sales && salesState !== "error" ? (
                                        (() => {
                                            const summary = salesSummary(sales);
                                            return (
                                                <div className={`transition-opacity duration-200 ${salesState === "loading" ? "opacity-50" : "opacity-100"}`}>
                                                    <p className="mt-2 flex flex-wrap items-center gap-3 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-white">
                                                        <span>
                                                            <Money amount={summary.revenue} currency={shop.currency} />
                                                        </span>
                                                        <TrendPill change={trend(summary.revenueChange)} context={t("revenue compared with the {days} days before", { days: sales.days })} />
                                                    </p>
                                                    <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-white/40">
                                                        <span className="inline-flex items-center gap-1.5">
                                                            {t.n(summary.orders, "{count} paid order", "{count} paid orders")}
                                                            <TrendPill change={trend(summary.ordersChange)} context={t("orders compared with the {days} days before", { days: sales.days })} />
                                                        </span>
                                                        {summary.revenueChange || summary.ordersChange ? (
                                                            <span className="text-white/25">{t("vs the {days} days before", { days: sales.days })}</span>
                                                        ) : sales.previousRevenue === null ? (
                                                            <span className="text-white/25">{t("No earlier period inside your {days} day history", { days: sales.maxDays })}</span>
                                                        ) : null}
                                                    </p>
                                                </div>
                                            );
                                        })()
                                    ) : salesState === "loading" ? (
                                        <div aria-hidden="true">
                                            <Skeleton className="mt-3 h-7 w-36" />
                                            <Skeleton className="mt-2 h-3 w-48" />
                                        </div>
                                    ) : null}
                                </div>

                                <div role="group" aria-label={t("Sales range")} className={segmentGroup}>
                                    {rangeOptions(ANALYTICS_RANGES, sales?.maxDays ?? ANALYTICS_DAYS.BASIC).map(({ days: range, locked }) =>
                                        locked ? (
                                            <Link
                                                key={range}
                                                href="/app/account/change-plan"
                                                title={t("{plan} shows up to {days} days", { plan: range <= ANALYTICS_DAYS.PRO ? "Pro" : "Network", days: range <= ANALYTICS_DAYS.PRO ? ANALYTICS_DAYS.PRO : ANALYTICS_DAYS.NETWORK })}
                                                aria-label={t("{days} days, available on {plans}", { days: range, plans: range <= ANALYTICS_DAYS.PRO ? t("Pro and Network") : "Network" })}
                                                className={segmentClass(false)}
                                            >
                                                <FontAwesomeIcon icon={faLock} className="text-[9px]" aria-hidden="true" />
                                                {t("{days}d", { days: range })}
                                            </Link>
                                        ) : (
                                            <button
                                                key={range}
                                                type="button"
                                                onClick={() => pickRange(range)}
                                                aria-pressed={salesDays === range}
                                                className={segmentClass(salesDays === range)}
                                            >
                                                {t("{days}d", { days: range })}
                                            </button>
                                        )
                                    )}
                                </div>
                            </div>

                            {salesState === "error" ? (
                                <div className="mt-6">
                                    <ErrorState title={t("Sales could not be loaded")} text={t("Your orders are safe. Check your connection and try again.")} onRetry={retrySales} />
                                </div>
                            ) : sales ? (
                                <div className={`mt-6 transition-opacity duration-200 motion-reduce:transition-none ${salesState === "loading" ? "opacity-50" : "opacity-100"}`}>
                                    <SalesChart series={sales.series} currency={shop.currency} />
                                </div>
                            ) : (
                                <div className="mt-6" aria-hidden="true">
                                    <Skeleton className="h-3 w-40" />
                                    <Skeleton className="mt-4 h-56 w-full rounded-xl" />
                                    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                                        {[0, 1, 2, 3].map((index) => (
                                            <Skeleton key={index} className="h-16 w-full rounded-xl" />
                                        ))}
                                    </div>
                                </div>
                            )}

                            {sales && sales.plan !== "NETWORK" && salesState !== "error" && (
                                <Link
                                    href="/app/account/change-plan"
                                    className={`mt-5 flex items-center justify-between gap-4 rounded-xl border border-purple-500/25 bg-purple-500/5 px-4 py-3 transition-colors duration-200 hover:border-purple-500/60 ${focusRing}`}
                                >
                                    <span className="text-sm font-medium text-white/60">
                                        {sales.plan === "PRO"
                                            ? t("Network charts {network} days of sales, not {pro}. Orders are never removed by a plan.", { network: ANALYTICS_DAYS.NETWORK, pro: ANALYTICS_DAYS.PRO })
                                            : t("Pro charts {pro} days of sales and Network {network}, not {basic}. Orders are never removed by a plan.", { pro: ANALYTICS_DAYS.PRO, network: ANALYTICS_DAYS.NETWORK, basic: ANALYTICS_DAYS.BASIC })}
                                    </span>
                                    <span className="whitespace-nowrap text-sm font-bold text-purple-300">{t("Upgrade")}</span>
                                </Link>
                            )}
                        </section>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            {earnings.map((tile, index) => (
                                <StatCard key={tile.label} index={index + 2} label={tile.label} icon={tile.icon} value={<Money amount={tile.amount} currency={shop.currency} />} />
                            ))}
                        </div>

                        <Panel label={t("MANAGE")} className="qs-rise" style={{ "--i": 5 }}>
                            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                                {[
                                    { href: `/app/shop/${shop.id}/products`, label: t("Products"), icon: faBoxOpen },
                                    { href: `/app/shop/${shop.id}/categories`, label: t("Server modes"), icon: faLayerGroup },
                                    { href: `/app/shop/${shop.id}/codes`, label: t("Promo codes"), icon: faTags },
                                    { href: `/app/shop/${shop.id}/vouchers`, label: t("Vouchers"), icon: faTicket },
                                    { href: `/app/shop/${shop.id}/orders`, label: t("Orders"), icon: faCalendarDays },
                                    { href: `/app/shop/${shop.id}/reports`, label: t("Reports"), icon: faChartColumn },
                                    { href: `/app/shop/${shop.id}/team`, label: t("Team"), icon: faUsers },
                                    { href: `/app/shop/${shop.id}/motd`, label: "MOTD", icon: faBullhorn },
                                    { href: `/app/shop/${shop.id}/setup`, label: t("Settings"), icon: faGear },
                                ].map((l) => (
                                    <Link
                                        key={l.href}
                                        href={l.href}
                                        className={`flex min-w-0 items-center gap-3 rounded-xl border border-white/[0.08] bg-white/5 p-4 transition-colors duration-200 hover:border-purple-500/40 ${focusRing}`}
                                    >
                                        <FontAwesomeIcon icon={l.icon} fixedWidth className="shrink-0 text-purple-400" aria-hidden="true" />
                                        <span className="min-w-0 text-sm font-bold text-white">{l.label}</span>
                                    </Link>
                                ))}
                            </div>
                        </Panel>

                        <Panel
                            className="qs-rise"
                            style={{ "--i": 6 }}
                            title={t("Minecraft plugin")}
                            description={
                                shop.last_plugin_at
                                    ? t("Your server runs the plugin, so paid items are delivered automatically. Adding another server takes the same steps.")
                                    : t("Install it on your server so purchased items get delivered automatically. The guide walks you through it in four steps.")
                            }
                            actions={
                                <>
                                    <Link href={PLUGIN_RELEASES_URL} target="_blank" rel="noopener noreferrer" className={secondaryButton}>
                                        <FontAwesomeIcon icon={faDownload} className="text-xs" aria-hidden="true" /> {t("Download")}
                                    </Link>
                                    <Link href={shop.last_plugin_at ? `/app/shop/${shop.id}/servers` : connectHref} className={shop.last_plugin_at ? secondaryButton : primaryButton}>
                                        <FontAwesomeIcon icon={shop.last_plugin_at ? faServer : faPlug} className="text-xs" aria-hidden="true" />
                                        {shop.last_plugin_at ? t("Servers") : t("Connection guide")}
                                    </Link>
                                </>
                            }
                        />
                    </div>
                )}
            </main>
        </>
    );
}
