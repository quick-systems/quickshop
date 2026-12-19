"use client";

import Image from "next/image";
import { signIn, useSession } from "next-auth/react";
import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";
import { usePopup } from "@/components/PopUpContext";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faBagShopping, faPlus } from "@fortawesome/free-solid-svg-icons";
import { faStripe } from "@fortawesome/free-brands-svg-icons";
import { StatTileSkeleton, RowSkeleton } from "@/components/Skeleton";
import SalesChart from "@/components/charts/SalesChart";
import { formatMoney } from "@/lib/currencies";
import { planName, shopLimitFor } from "@/lib/plans";
import { SetupChecklist } from "@/components/dash/flow";
import { Badge, EmptyState, ErrorState, ItemSlot, PageHeader, Panel, RedirectingNotice, StatCard, TrendPill, XpMeter, focusRing, pageClass, primaryButton, smallButton, textLink } from "@/components/dash/ui";

function Meter({ ratio }) {
  return <XpMeter ratio={ratio} className="mt-4" />;
}

function trendFrom(change) {
  if (change == null) return null;
  if (change === 0) return { direction: "flat", label: "No change" };
  return { direction: change > 0 ? "up" : "down", label: `${change > 0 ? "+" : ""}${change}%` };
}

export default function App() {
  const { data: session, status } = useSession();
  const { showPopup } = usePopup();

  const [stats, setStats] = useState({});
  const [last30, setLast30] = useState(null);
  const [loadingStats, setLoadingStats] = useState(true);

  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [ordersFailed, setOrdersFailed] = useState(false);

  const [shops, setShops] = useState([]);
  const [maxShops, setMaxShops] = useState(0);
  const [plan, setPlan] = useState("BASIC");
  const [loadingShops, setLoadingShops] = useState(true);
  const [shopsFailed, setShopsFailed] = useState(false);

  const [stripeReady, setStripeReady] = useState(true);
  const [stripeKnown, setStripeKnown] = useState(false);

  const loadStats = useCallback(() => {
    setLoadingStats(true);
    return fetch("/api/account/stats", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!data.error && data.stats && typeof data.stats === "object") {
          setStats(data.stats);
          const current = data.plan ?? (data.account_type === "premium" ? "PRO" : "BASIC");
          setPlan(current);
          setMaxShops(data.shop_limit !== undefined ? data.shop_limit : shopLimitFor(current));
          setLast30(data.last30 ?? null);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingStats(false));
  }, []);

  const loadOrders = useCallback(() => {
    setLoadingOrders(true);
    setOrdersFailed(false);
    return fetch("/api/orders?limit=5", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (data.error || !Array.isArray(data.orders)) throw new Error("orders");
        setOrders(data.orders);
      })
      .catch(() => setOrdersFailed(true))
      .finally(() => setLoadingOrders(false));
  }, []);

  const loadShops = useCallback(() => {
    setLoadingShops(true);
    setShopsFailed(false);
    return fetch("/api/shops", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (data.error || !Array.isArray(data.shops)) throw new Error("shops");
        setShops(data.shops);
      })
      .catch(() => setShopsFailed(true))
      .finally(() => setLoadingShops(false));
  }, []);

  useEffect(() => {
    if (status === "unauthenticated") {
      signIn("discord", { callbackUrl: "/app" });
      return;
    }

    if (status === "authenticated" && session?.user?.email) {
      const timer = setTimeout(() => {
        loadStats();
        loadOrders();
        loadShops();
      }, 0);

      fetch("/api/stripe/status")
        .then((res) => res.json())
        .then((data) => {
          if (!data.error && data.configured !== false) {
            setStripeReady(Boolean(data.ready));
            setStripeKnown(true);
          }
        })
        .catch(() => {});

      return () => clearTimeout(timer);
    }
  }, [status, session?.user?.email, showPopup, loadStats, loadOrders, loadShops]);

  function formatUnixTimestamp(timestamp) {
    const date = new Date(Number(timestamp) * 1000);
    const pad = (n) => n.toString().padStart(2, "0");
    return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} at ${pad(
      date.getHours()
    )}:${pad(date.getMinutes())}`;
  }

  if (status !== "authenticated") return <RedirectingNotice status={status} />;

  const earned = Number(stats.earned || 0);
  const firstRun = !loadingShops && !shopsFailed && shops.length === 0;
  const statsReady = !loadingStats && stats && Object.keys(stats).length > 0;
  const earnedLines = Array.isArray(stats.earned_by_currency) ? stats.earned_by_currency : [];

  return (
    <main className={pageClass}>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
        <PageHeader
          className="mb-2"
          eyebrow="DASHBOARD"
          title={`Hello, ${session?.user?.name ?? "there"}`}
          actions={
            <Link href="/app/new" className={`${primaryButton} qs-press`}>
              <FontAwesomeIcon icon={faPlus} className="text-xs" aria-hidden="true" /> New shop
            </Link>
          }
        />

        {firstRun && (
          <SetupChecklist
            id="first-run-title"
            eyebrow="GET STARTED"
            title="Open your first shop"
            description="Four steps from here to your first sale. The first one takes about a minute."
            items={[
              { key: "shop", title: "Create your shop", text: "Name it, then pick a currency and a store language." },
              { key: "products", title: "Add what you sell", text: "Ranks, keys or kits, each with the console commands that deliver it." },
              {
                key: "stripe",
                title: "Connect Stripe",
                text: "Payments go straight to your own Stripe account.",
                done: stripeKnown && stripeReady,
                href: "/app/wallet",
                cta: "Connect",
              },
              { key: "plugin", title: "Install the plugin", text: "Purchases are delivered on your server, even when you are offline." },
            ]}
            action={
              <>
                <Link href="/app/new" className={`${primaryButton} qs-press group px-5 py-2.5`}>
                  Create your shop
                  <FontAwesomeIcon icon={faArrowRight} className="text-xs transition-transform duration-300 group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
                </Link>
                <Link href="/docs#healthy-stripe-account" className={textLink}>Read the seller guide</Link>
              </>
            }
          />
        )}

        {!stripeReady && !loadingShops && !shopsFailed && !firstRun && (
          <Link
            href="/app/wallet"
            className={`qs-rise qs-press group flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-purple-500/40 qs-surface p-5 hover:border-purple-500 sm:p-6 ${focusRing}`}
          >
            <div className="flex min-w-0 items-center gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/5 text-2xl text-white" aria-hidden="true">
                <FontAwesomeIcon icon={faStripe} />
              </span>
              <div className="min-w-0">
                <p className="font-bold text-white">Connect Stripe to start getting paid</p>
                <p className="mt-1 text-sm font-medium text-white/45">
                  Your shops cannot take payments until your Stripe account is connected.
                </p>
              </div>
            </div>
            <span className="flex items-center gap-2 text-sm font-bold text-purple-300 transition-colors duration-200 group-hover:text-white">
              Set up payments
              <FontAwesomeIcon icon={faArrowRight} className="text-xs transition-transform duration-300 group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
            </span>
          </Link>
        )}

        {loadingStats ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatTileSkeleton />
            <StatTileSkeleton />
            <StatTileSkeleton />
          </div>
        ) : !stats || Object.keys(stats).length === 0 ? (
          <ErrorState title="Statistics could not be loaded" text="Your shops and orders are safe." onRetry={loadStats} />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            <StatCard
              index={0}
              label="YOUR SHOPS"
              value={maxShops == null ? `${stats.shops ?? 0}` : `${stats.shops ?? 0}/${maxShops}`}
              hint={
                stats.shared_shops
                  ? `+ ${stats.shared_shops} shared with you`
                  : maxShops == null
                    ? `${planName(plan)} plan, no shop limit`
                    : `${planName(plan)} plan, Network has no shop limit`
              }
            >
              <Meter ratio={maxShops ? (stats.shops ?? 0) / maxShops : 0} />
            </StatCard>
            <StatCard index={1} label="PRODUCTS SOLD" value={stats.products_sold ?? 0} hint="All time">
              <Meter ratio={(stats.products_sold ?? 0) / 500} />
            </StatCard>
            <div className="col-span-2 sm:col-span-1">
            <StatCard
              index={2}
              label="EARNED"
              value={earnedLines.length ? formatMoney(earnedLines[0].amount, earnedLines[0].currency) : formatMoney(earned, "PLN")}
              hint={
                earnedLines.length > 1
                  ? `Also ${earnedLines
                      .slice(1)
                      .map((line) => formatMoney(line.amount, line.currency))
                      .join(", ")}`
                  : "Across all your shops, after refunds"
              }
            >
              <Meter ratio={earned > 0 || earnedLines.length ? 1 : 0} />
            </StatCard>
            </div>
          </div>
        )}

        {last30 && (
          <Panel
            className="qs-rise"
            label={`LAST ${last30.days} DAYS`}
            actions={
              last30.ordersChange != null ? (
                <p className="flex items-center gap-2 text-xs font-medium text-white/40">
                  Orders <TrendPill change={trendFrom(last30.ordersChange)} context={`orders compared with the ${last30.days} days before`} /> vs the {last30.days} days before
                </p>
              ) : null
            }
          >
            <p className="mt-2 flex flex-wrap items-center gap-3 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-white sm:text-[28px]">
              {last30.currency ? formatMoney(last30.revenue, last30.currency) : "No sales yet"}
              <TrendPill change={trendFrom(last30.revenueChange)} context={`revenue compared with the ${last30.days} days before`} />
            </p>
            <p className="mt-1.5 text-sm font-medium text-white/45">
              {last30.currency ? "Across your shops. The breakdown is under the chart." : "Sales from all your shops show up here."}
            </p>

            <div className="mt-6">
              <SalesChart series={last30.series} currency={last30.currency || "PLN"} />
            </div>

            {last30.otherCurrencies?.length > 0 && (
              <p className="mt-4 text-xs font-medium text-white/40">
                Shown in {last30.currency}. Also earned{" "}
                {last30.otherCurrencies
                  .map((c) => formatMoney(c.revenue, c.currency))
                  .join(", ")}{" "}
                in this period. Open a shop to see its own chart.
              </p>
            )}
          </Panel>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          <Panel
            className="overflow-hidden lg:col-span-3"
            title={
              <>
                Your shops{" "}
                {statsReady && <span className="ml-1 font-mono text-sm font-normal text-white/35">{maxShops == null ? stats.shops ?? 0 : `${stats.shops ?? 0}/${maxShops}`}</span>}
              </>
            }
          >
            <div className="-mx-5 -mb-5 mt-5 grid max-h-96 divide-y divide-white/[0.06] overflow-y-auto border-t border-white/[0.06] sm:-mx-7 sm:-mb-7">
              {loadingShops && (
                <div className="grid gap-2 px-5 py-4 sm:px-7">
                  <RowSkeleton />
                  <RowSkeleton />
                </div>
              )}
              {!loadingShops && shopsFailed && (
                <div className="px-5 py-5 sm:px-7"><ErrorState title="Your shops could not be loaded" text="Check your connection and try again." onRetry={loadShops} /></div>
              )}
              {!loadingShops && !shopsFailed && shops.length === 0 && (
                <div className="px-5 py-5 sm:px-7"><EmptyState
                  title="You have no shops yet"
                  action={
                    <Link href="/app/new" className={smallButton}>
                      Create your first shop
                    </Link>
                  }
                /></div>
              )}
              {shops.map((shop) => (
                <Link
                  key={shop.id}
                  href={`/app/shop/${shop.id}`}
                  className={`qs-row group flex items-center gap-4 px-5 py-3.5 outline-none focus-visible:bg-white/[0.03] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-purple-500/60 sm:px-7`}
                >
                  <span className="qs-slot h-10 w-10">
                    <Image
                      src={shop.logo ? `/api/image/?url=${encodeURIComponent(shop.logo)}` : "/logo-2.png"}
                      width={40}
                      height={40}
                      alt=""
                      className={shop.logo ? "h-full w-full object-cover" : "h-6 w-6 object-contain opacity-80"}
                      unoptimized={!!shop.logo}
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex min-w-0 items-center gap-2 text-sm font-semibold text-white">
                      <span className="truncate">{shop.name}</span>
                      {shop.owned === false && <Badge tone="muted">Shared</Badge>}
                    </p>
                    <p className="truncate font-mono text-xs text-white/35">{shop.id}</p>
                  </div>
                  <span className="flex shrink-0 items-center gap-2 text-sm font-semibold text-white/50 transition-colors duration-200 group-hover:text-white">
                    <span className="hidden sm:inline">Manage</span>
                    <FontAwesomeIcon icon={faArrowRight} className="text-xs transition-transform duration-300 group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          </Panel>

          <Panel
            className="overflow-hidden lg:col-span-2"
            title="Last orders"
            actions={
              <Link href="/app/orders" className={textLink}>
                See all
              </Link>
            }
          >
            <div className="-mx-5 -mb-5 mt-5 grid divide-y divide-white/[0.06] border-t border-white/[0.06] sm:-mx-7 sm:-mb-7">
              {loadingOrders && (
                <div className="grid gap-2 px-5 py-4 sm:px-7">
                  <RowSkeleton />
                  <RowSkeleton />
                </div>
              )}
              {!loadingOrders && ordersFailed && (
                <div className="px-5 py-5 sm:px-7"><ErrorState title="Orders could not be loaded" text="Check your connection and try again." onRetry={loadOrders} /></div>
              )}
              {!loadingOrders && !ordersFailed && orders.length === 0 && <div className="px-5 py-5 sm:px-7"><EmptyState icon={faBagShopping} title="No orders yet" text="Sales from all your shops show up here." /></div>}
              {!loadingOrders && !ordersFailed && orders.map((order) => (
                <Link
                  key={order.id}
                  href={`/app/shop/${order.shop_id}/orders/${order.id}`}
                  className={`qs-row flex items-center justify-between gap-3 px-5 py-3 outline-none focus-visible:bg-white/[0.03] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-purple-500/60 sm:px-7`}
                >
                  <ItemSlot src={order.icon} icon={faBagShopping} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-white">{order.product || "Order"}</span>
                    <span className="mt-0.5 block truncate font-mono text-xs text-white/40">{formatUnixTimestamp(order.date)}</span>
                  </span>
                  <span className={`shrink-0 text-sm font-semibold tabular-nums ${order.refunded ? "text-white/40 line-through" : "text-white"}`}>{formatMoney(order.price, order.currency)}</span>
                </Link>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </main>
  );
}
