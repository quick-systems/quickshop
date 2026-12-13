"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useSession, signIn } from "next-auth/react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faLock, faTriangleExclamation, faGear, faArrowUpRightFromSquare, faCalendarDays, faDollarSign, faDownload, faArrowRight, faBoxOpen, faLayerGroup, faTags, faTicket, faUsers, faBullhorn } from "@fortawesome/free-solid-svg-icons";
import Loader from "@/components/Loader";
import { ShopHomeSkeleton } from "@/components/Skeleton";
import LogoUpload from "@/components/LogoUpload";
import { useToast } from "@/components/ToastContext";
import CountUp from "@/components/CountUp";
import SalesChart from "@/components/charts/SalesChart";
import { CURRENCIES } from "@/lib/currencies";
import { ANALYTICS_DAYS, ANALYTICS_RANGES } from "@/lib/config";
import { rangeOptions, salesSummary } from "@/lib/analytics-view";
import { ErrorState, TrendPill, focusRing } from "@/components/dash/ui";
import { SetupChecklist } from "@/components/dash/flow";
import { Skeleton } from "@/components/Skeleton";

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

    const [shop, setShop] = useState(null);
    const [sales, setSales] = useState(null);
    const [salesDays, setSalesDays] = useState(30);
    const [salesState, setSalesState] = useState("loading");
    const [salesAttempt, setSalesAttempt] = useState(0);
    const [loadedId, setLoadedId] = useState(null);
    const loading = loadedId !== id;
    const [onboardingCompleted, setOnboardingCompleted] = useState(false);
    const [notFound, setNotFound] = useState(false);

    const [logoError, setLogoError] = useState(false);
    const [shopLogo, setShopLogo] = useState("");
    const [logoPopupShown, setLogoPopupShown] = useState(false);

    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        if (status === "unauthenticated") {
            signIn("discord", { callbackUrl: window.location.href });
        }
    }, [status]);

    const fetchShop = useCallback((signal) => {
        if (!id || !session?.user?.email) return;

        fetch(`/api/shops/${id}`, { signal })
            .then(res => res.json())
            .then(data => {
                if (signal?.aborted) return;
                if (data.error || !data.shop) {
                    setNotFound(true);
                } else {
                    setNotFound(false);
                    setShop(data.shop);
                    setOnboardingCompleted(data.shop.onboarding_completed);
                    setShopLogo(data.shop.logo || "");
                    setLogoError(false);
                }
                setLoadedId(id);
            })
            .catch(() => {
                if (signal?.aborted) return;
                setNotFound(true);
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

    const retrySales = () => {
        setSalesState("loading");
        setSalesAttempt((value) => value + 1);
    };

    useEffect(() => {
        if (!loading && notFound) {
            router.push("/app");
        }
    }, [loading, notFound, router]);

    useEffect(() => {
        if (shop) {
            const timer = setTimeout(() => setMounted(true), 60);
            return () => clearTimeout(timer);
        }
    }, [shop]);

    useEffect(() => {
        if (!logoPopupShown) return;
        const handleKey = (event) => {
            if (event.key === "Escape") setLogoPopupShown(false);
        };
        document.addEventListener("keydown", handleKey);
        return () => document.removeEventListener("keydown", handleKey);
    }, [logoPopupShown]);

    const submitLogoUpdate = () => {
        fetch(`/api/shops/${shop.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ logo: shopLogo }),
        })
            .then(res => res.json())
            .then(() => {
                setLogoPopupShown(false);
                fetchShop();
            })
            .catch(() => {
                setLogoPopupShown(false);
                window.location.reload();
            });
    };

    if (status === "loading" || !session?.user?.email) {
        return (
            <div className="flex items-center justify-center h-screen md:pl-72">
                <Loader />
            </div>
        );
    }

    const productCount = shop?._count?.products;

    const earnings = shop
        ? [
              { label: "LAST 24 HOURS", icon: faDollarSign, amount: shop.earned_today },
              { label: "LAST 7 DAYS", icon: faCalendarDays, amount: shop.earned_7d },
              { label: "LAST 30 DAYS", icon: faCalendarDays, amount: shop.earned_30d },
          ]
        : [];

    return (
        <>
            <div
                onClick={() => setLogoPopupShown(false)}
                className={`fixed inset-0 z-[9999] flex items-center justify-center p-6 duration-300 ${
                    logoPopupShown
                        ? "pointer-events-auto bg-black/70 opacity-100 backdrop-blur-md"
                        : "pointer-events-none bg-black/0 opacity-0 backdrop-blur-none"
                }`}
            >
                <div
                    onClick={(event) => event.stopPropagation()}
                    className={`w-full max-w-sm rounded-2xl border border-white/10 bg-[#0d0d0f] p-6 shadow-2xl duration-300 ease-out ${
                        logoPopupShown ? "translate-y-0 scale-100 opacity-100" : "translate-y-2 scale-95 opacity-0"
                    }`}
                >
                    <h2 className="text-xl font-bold text-white">Shop logo</h2>
                    <p className="mt-2 text-sm font-medium text-white/40">
                        Upload an image to use as your shop logo.
                    </p>
                    <div className="mt-5">
                        <LogoUpload
                            value={shopLogo}
                            onChange={(url) => { setShopLogo(url); setLogoError(false); }}
                            kind="logos"
                            shopId={id}
                            onError={(msg) => toast("Upload failed", msg, { type: "error" })}
                        />
                    </div>
                    <div className="mt-6 flex justify-end gap-2">
                        <button
                            onClick={() => setLogoPopupShown(false)}
                            className="cursor-pointer rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-white/25 hover:text-white"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={submitLogoUpdate}
                            className="cursor-pointer rounded-xl bg-purple px-4 py-2 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500"
                        >
                            Update
                        </button>
                    </div>
                </div>
            </div>

            <div className="min-h-screen px-6 pb-16 pt-20 md:pl-72 md:pt-10">
                {loading && <ShopHomeSkeleton />}
                {!loading && shop && (
                    <div
                        className={`mx-auto flex w-full max-w-5xl flex-col gap-4 transition-[opacity,transform] duration-500 ${
                            mounted ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
                        }`}
                    >
                        <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
                            <div className="flex flex-wrap items-start justify-between gap-4">
                                <div className="flex items-center gap-4">
                                    <button
                                        onClick={() => setLogoPopupShown(true)}
                                        title="Change logo"
                                        className="h-16 w-16 shrink-0 cursor-pointer overflow-hidden rounded-full border border-white/10 transition-colors duration-200 hover:border-purple-500/50"
                                    >
                                        {!logoError && shopLogo ? (
                                            <Image
                                                width={64}
                                                height={64}
                                                src={`/api/image?url=${shopLogo}`}
                                                alt="shop logo"
                                                className="h-16 w-16 object-cover"
                                                onError={() => setLogoError(true)}
                                            />
                                        ) : (
                                            <span className="flex h-16 w-16 flex-col items-center justify-center gap-1 bg-white/5 text-[10px] font-bold text-white/40">
                                                <FontAwesomeIcon icon={faTriangleExclamation} />
                                                Not set
                                            </span>
                                        )}
                                    </button>
                                    <div className="min-w-0">
                                        <h1 className="truncate text-2xl font-black text-white">{shop.name}</h1>
                                        <p className="mt-1 font-mono text-xs text-white/30">{shop.id}</p>
                                        {shop.owned === false && (
                                            <p className="mt-2 inline-block rounded-full border border-white/10 px-3 py-1 text-xs font-bold text-white/40">
                                                Shared with you
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <div className="flex gap-2">
                                    <Link
                                        href={`/app/shop/${shop.id}/setup`}
                                        className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
                                    >
                                        <FontAwesomeIcon icon={faGear} className="mr-2 text-xs" /> Edit
                                    </Link>
                                    <Link
                                        href={`/shop/${shop.id}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
                                    >
                                        <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="mr-2 text-xs" /> View
                                    </Link>
                                </div>
                            </div>

                            <div className="mt-8 flex flex-wrap items-end justify-between gap-4 border-t border-white/5 pt-6">
                                <div>
                                    <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">TOTAL EARNED</p>
                                    <p className="mt-2 text-3xl font-black text-white">
                                        <Money amount={shop.total_earned} currency={shop.currency} />
                                    </p>
                                </div>
                                <Link
                                    href={`/app/shop/${shop.id}/orders`}
                                    className="group flex items-center gap-2 text-sm font-bold text-white/50 transition-colors duration-200 hover:text-purple-500"
                                >
                                    See orders
                                    <FontAwesomeIcon icon={faArrowRight} className="text-xs transition-[color,translate] duration-300 group-hover:translate-x-1" />
                                </Link>
                            </div>
                        </div>

                        {(!onboardingCompleted || productCount === 0) && (
                            <SetupChecklist
                                id="shop-setup-title"
                                eyebrow="SETUP"
                                title="Get your shop ready"
                                description={
                                    onboardingCompleted
                                        ? "Your store is live. A few more steps and players can buy from it."
                                        : "Your store is not live until you pick a theme."
                                }
                                items={[
                                    { key: "created", title: "Create your shop", done: true },
                                    {
                                        key: "theme",
                                        title: "Pick a theme",
                                        text: "Your store goes live once it has a look. You can change it any time.",
                                        done: onboardingCompleted,
                                        href: "/app/themes",
                                        cta: "Browse themes",
                                    },
                                    {
                                        key: "product",
                                        title: "Add your first product",
                                        text: "Set a price and the console commands that deliver it.",
                                        done: productCount > 0,
                                        href: `/app/shop/${shop.id}/products/new`,
                                        cta: "Add product",
                                    },
                                    {
                                        key: "server",
                                        title: "Connect your server",
                                        text: "Put the shop ID and an API key in the plugin config, then run /quickshop test.",
                                        done: Boolean(shop.last_plugin_at),
                                        href: `/app/shop/${shop.id}/setup`,
                                        cta: "Open settings",
                                    },
                                ]}
                            />
                        )}

                        <section aria-labelledby="sales-title" aria-busy={salesState === "loading"} className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-5 sm:p-8">
                            <div className="flex flex-wrap items-start justify-between gap-4">
                                <div className="min-w-0">
                                    <h2 id="sales-title" className="font-mono text-[10px] tracking-[0.3em] text-white/35">
                                        SALES, LAST {salesDays} DAYS
                                    </h2>
                                    {sales && salesState !== "error" ? (
                                        (() => {
                                            const summary = salesSummary(sales);
                                            return (
                                                <div className={`transition-opacity duration-200 ${salesState === "loading" ? "opacity-50" : "opacity-100"}`}>
                                                    <p className="mt-2 flex flex-wrap items-center gap-3 text-2xl font-black tabular-nums text-white">
                                                        <span>
                                                            <Money amount={summary.revenue} currency={shop.currency} />
                                                        </span>
                                                        <TrendPill change={summary.revenueChange} context={`revenue compared with the ${sales.days} days before`} />
                                                    </p>
                                                    <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-white/40">
                                                        <span>
                                                            {summary.orders} paid order{summary.orders === 1 ? "" : "s"}
                                                        </span>
                                                        {summary.ordersChange && (
                                                            <span className="inline-flex items-center gap-1.5">
                                                                orders <TrendPill change={summary.ordersChange} context={`orders compared with the ${sales.days} days before`} />
                                                            </span>
                                                        )}
                                                        {summary.revenueChange ? (
                                                            <span className="text-white/25">vs the {sales.days} days before</span>
                                                        ) : sales.previousRevenue === null ? (
                                                            <span className="text-white/25">No earlier period inside your {sales.maxDays} day history</span>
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

                                <div role="group" aria-label="Sales range" className="flex rounded-lg border border-white/10 p-0.5">
                                    {rangeOptions(ANALYTICS_RANGES, sales?.maxDays ?? ANALYTICS_DAYS.BASIC).map(({ days: range, locked }) =>
                                        locked ? (
                                            <Link
                                                key={range}
                                                href="/app/account/change-plan"
                                                title={`Pro shows up to ${ANALYTICS_DAYS.PRO} days`}
                                                aria-label={`${range} days, available on Pro`}
                                                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-mono text-[11px] text-white/30 transition-colors duration-200 hover:text-purple-300 ${focusRing}`}
                                            >
                                                <FontAwesomeIcon icon={faLock} className="text-[9px]" aria-hidden="true" />
                                                {range}d
                                            </Link>
                                        ) : (
                                            <button
                                                key={range}
                                                type="button"
                                                onClick={() => pickRange(range)}
                                                aria-pressed={salesDays === range}
                                                className={`rounded-md px-3 py-1.5 font-mono text-[11px] transition-colors duration-200 ${focusRing} ${
                                                    salesDays === range ? "bg-purple-600 text-white" : "text-white/55 hover:text-white"
                                                }`}
                                            >
                                                {range}d
                                            </button>
                                        )
                                    )}
                                </div>
                            </div>

                            {salesState === "error" ? (
                                <div className="mt-6">
                                    <ErrorState title="Sales could not be loaded" text="Your orders are safe. Check your connection and try again." onRetry={retrySales} />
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

                            {sales && sales.plan !== "PRO" && salesState !== "error" && (
                                <Link
                                    href="/app/account/change-plan"
                                    className={`mt-5 flex items-center justify-between gap-4 rounded-xl border border-purple-500/25 bg-purple-500/5 px-4 py-3 transition-colors duration-200 hover:border-purple-500/60 ${focusRing}`}
                                >
                                    <span className="text-sm font-medium text-white/60">
                                        Pro keeps {ANALYTICS_DAYS.PRO} days of history, not {ANALYTICS_DAYS.BASIC}, and compares each period with the one before.
                                    </span>
                                    <span className="whitespace-nowrap text-sm font-bold text-purple-300">Upgrade</span>
                                </Link>
                            )}
                        </section>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            {earnings.map((tile) => (
                                <div key={tile.label} className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-6">
                                    <div className="flex items-center justify-between">
                                        <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">{tile.label}</p>
                                        <FontAwesomeIcon icon={tile.icon} className="text-xs text-white/20" />
                                    </div>
                                    <p className="mt-4 text-2xl font-black text-white">
                                        <Money amount={tile.amount} currency={shop.currency} />
                                    </p>
                                </div>
                            ))}
                        </div>

                        <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
                            <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">MANAGE</p>
                            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                                {[
                                    { href: `/app/shop/${shop.id}/products`, label: "Products", icon: faBoxOpen },
                                    { href: `/app/shop/${shop.id}/categories`, label: "Server modes", icon: faLayerGroup },
                                    { href: `/app/shop/${shop.id}/codes`, label: "Promo codes", icon: faTags },
                                    { href: `/app/shop/${shop.id}/vouchers`, label: "Vouchers", icon: faTicket },
                                    { href: `/app/shop/${shop.id}/orders`, label: "Orders", icon: faCalendarDays },
                                    { href: `/app/shop/${shop.id}/team`, label: "Team", icon: faUsers },
                                    { href: `/app/shop/${shop.id}/motd`, label: "MOTD", icon: faBullhorn },
                                    { href: `/app/shop/${shop.id}/setup`, label: "Settings", icon: faGear },
                                ].map((l) => (
                                    <Link
                                        key={l.href}
                                        href={l.href}
                                        className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-4 transition-colors duration-200 hover:border-purple-500/40"
                                    >
                                        <FontAwesomeIcon icon={l.icon} className="text-purple-500" />
                                        <span className="text-sm font-bold text-white">{l.label}</span>
                                    </Link>
                                ))}
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
                            <div>
                                <h2 className="text-lg font-bold text-white">Minecraft plugin</h2>
                                <p className="mt-2 text-sm font-medium text-white/40">
                                    Install it on your server so purchased items get delivered automatically.
                                </p>
                            </div>
                            <Link
                                href="https://github.com/quick-systems/minecraft-plugin/releases/latest"
                                target="_blank"
                                className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
                            >
                                <FontAwesomeIcon icon={faDownload} className="mr-2 text-xs" /> Download
                            </Link>
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}
