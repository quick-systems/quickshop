"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useSession, signIn } from "next-auth/react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTriangleExclamation, faGear, faArrowUpRightFromSquare, faCalendarDays, faDollarSign, faDownload, faArrowRight, faBoxOpen, faLayerGroup, faTags, faTicket, faUsers } from "@fortawesome/free-solid-svg-icons";
import Loader from "@/components/Loader";
import { ShopHomeSkeleton } from "@/components/Skeleton";
import LogoUpload from "@/components/LogoUpload";
import { useToast } from "@/components/ToastContext";
import CountUp from "@/components/CountUp";
import SalesChart from "@/components/charts/SalesChart";
import { CURRENCIES } from "@/lib/currencies";
import { ANALYTICS_DAYS, ANALYTICS_RANGES } from "@/lib/config";

/** An amount that counts up when it scrolls in, with the shop's currency symbol. */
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
    const [loading, setLoading] = useState(true);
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

    const fetchShop = () => {
        if (!id || !session?.user?.email) return;

        setLoading(true);
        fetch(`/api/shops/${id}`)
            .then(res => res.json())
            .then(data => {
                if (data.error || !data.shop) {
                    setNotFound(true);
                } else {
                    setShop(data.shop);
                    setOnboardingCompleted(data.shop.onboarding_completed);
                    setShopLogo(data.shop.logo || "");
                    setLogoError(false);
                }
                setLoading(false);
            })
            .catch(() => {
                setNotFound(true);
                setLoading(false);
            });
    };

    useEffect(() => {
        if (status === "loading") return;
        if (status === "authenticated" && session?.user?.email) {
            fetchShop();
        }
        if (status === "unauthenticated") {
            setNotFound(true);
        }
    }, [id, status, session?.user?.email]);

    // Sales are fetched separately from the shop so switching range refreshes
    // the chart alone. Folding it into fetchShop would set `loading` and flash
    // the page skeleton every time someone clicks 7d.
    useEffect(() => {
        if (!id || status !== "authenticated" || !session?.user?.email) return;

        let cancelled = false;
        fetch(`/api/shops/${id}/sales?days=${salesDays}`)
            .then((r) => r.json())
            .then((d) => { if (!cancelled && !d.error) setSales(d); })
            .catch(() => {});

        // Two range clicks in quick succession can resolve out of order, and the
        // slower one would win. This drops any response whose request is stale.
        return () => { cancelled = true; };
    }, [id, salesDays, status, session?.user?.email]);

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

    const earnings = shop
        ? [
              { label: "TODAY", icon: faDollarSign, amount: shop.earned_today },
              { label: "LAST 7 DAYS", icon: faCalendarDays, amount: shop.earned_7d },
              { label: "THIS MONTH", icon: faCalendarDays, amount: shop.earned_30d },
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
                                        {/* A shop you were invited onto looks the same as your own,
                                            so say which it is rather than letting the difference
                                            surface as a refused delete. */}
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

                        {sales && sales.series && (
                            <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-6 sm:p-8">
                                <div className="flex flex-wrap items-end justify-between gap-4">
                                    <div>
                                        <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">
                                            LAST {sales.days} DAYS
                                        </p>
                                        <p className="mt-2 text-2xl font-black text-white">
                                            <Money amount={sales.totalRevenue} currency={shop.currency} />
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-4">
                                        <p className="font-mono text-xs text-white/30">
                                            {sales.totalOrders} order{sales.totalOrders === 1 ? "" : "s"}
                                        </p>

                                        {/* Ranges past the plan's cap are shown but locked, so the
                                            limit is legible as a plan boundary rather than as a
                                            missing feature. */}
                                        <div className="flex rounded-lg border border-white/10 p-0.5">
                                            {ANALYTICS_RANGES.map((range) => {
                                                const locked = range > (sales.maxDays ?? range);
                                                const active = !locked && sales.days === range;
                                                return (
                                                    <button
                                                        key={range}
                                                        type="button"
                                                        onClick={() => {
                                                            if (locked) router.push("/app/account/change-plan");
                                                            else setSalesDays(range);
                                                        }}
                                                        title={locked ? "Pro shows up to 90 days" : undefined}
                                                        className={`rounded-md px-3 py-1 font-mono text-[11px] transition-colors duration-200 ${
                                                            active
                                                                ? "bg-purple-600 text-white"
                                                                : locked
                                                                  ? "text-white/25 hover:text-purple-300"
                                                                  : "text-white/50 hover:text-white"
                                                        }`}
                                                    >
                                                        {range}d{locked ? " \u00b7 PRO" : ""}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                                <div className="mt-6">
                                    <SalesChart series={sales.series} currency={shop.currency} />
                                </div>

                                {sales.plan !== "PRO" && (
                                    <Link
                                        href="/app/account/change-plan"
                                        className="mt-5 flex items-center justify-between gap-4 rounded-xl border border-purple-500/25 bg-purple-500/5 px-4 py-3 transition-colors duration-200 hover:border-purple-500/60"
                                    >
                                        <span className="text-sm font-medium text-white/60">
                                            Pro keeps {ANALYTICS_DAYS.PRO} days of history, not {ANALYTICS_DAYS.BASIC}.
                                        </span>
                                        <span className="whitespace-nowrap text-sm font-bold text-purple-300">
                                            Upgrade
                                        </span>
                                    </Link>
                                )}
                            </div>
                        )}

                        {!onboardingCompleted && (
                            <Link
                                href={`/app/shop/${shop.id}/setup`}
                                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-purple-500/40 bg-[#0d0d0f] p-6 transition-colors duration-200 hover:border-purple-500"
                            >
                                <div>
                                    <p className="font-bold text-white">Finish setting up your shop</p>
                                    <p className="mt-1 text-sm font-medium text-white/40">
                                        Your shop is not live until the configuration is complete.
                                    </p>
                                </div>
                                <span className="flex items-center gap-2 text-sm font-bold text-purple-500">
                                    Finish configuration
                                    <FontAwesomeIcon icon={faArrowRight} className="text-xs" />
                                </span>
                            </Link>
                        )}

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
