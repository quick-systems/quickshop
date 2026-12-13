"use client";

import Image from "next/image";
import { signIn, useSession } from "next-auth/react";
import Link from "next/link";
import React, { useEffect, useState } from "react";
import { usePopup } from "@/components/PopUpContext";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faArrowTrendDown, faArrowTrendUp, faClock, faPlus } from "@fortawesome/free-solid-svg-icons";
import { faStripe } from "@fortawesome/free-brands-svg-icons";
import { StatTileSkeleton, RowSkeleton } from "@/components/Skeleton";
import SalesChart from "@/components/charts/SalesChart";
import { formatMoney } from "@/lib/currencies";
import { SetupChecklist } from "@/components/dash/flow";
import { focusRing, primaryButton } from "@/components/dash/ui";

function StatTile({ label, value, hint, progress }) {
  const pct = Math.max(0, Math.min(100, progress * 100));

  return (
    <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-6">
      <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">{label}</p>
      <p className="mt-4 text-3xl font-black text-white">{value}</p>
      <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-white/5">
        <div
          className="h-full rounded-full bg-purple-500 duration-700 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
      {hint && <p className="mt-3 text-xs font-medium text-white/30">{hint}</p>}
    </div>
  );
}

function Trend({ change }) {
  if (change == null) return null;
  const up = change >= 0;

  return (
    <span className={`inline-flex items-center gap-1 text-xs font-bold ${up ? "text-green-400" : "text-red-400"}`}>
      <FontAwesomeIcon icon={up ? faArrowTrendUp : faArrowTrendDown} className="text-[10px]" />
      {up ? "+" : ""}{change}%
    </span>
  );
}

export default function App() {
  const { data: session, status } = useSession();
  const { showPopup } = usePopup();

  const [mounted, setMounted] = useState(false);

  const [stats, setStats] = useState({});
  const [last30, setLast30] = useState(null);
  const [loadingStats, setLoadingStats] = useState(true);

  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);

  const [shops, setShops] = useState([]);
  const [maxShops, setMaxShops] = useState(0);
  const [loadingShops, setLoadingShops] = useState(true);

  const [stripeReady, setStripeReady] = useState(true);
  const [stripeKnown, setStripeKnown] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 60);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (status === "unauthenticated") {
      signIn("discord", { callbackUrl: "/app" });
      return;
    }

    if (status === "authenticated" && session?.user?.email) {
      fetch(
        "/api/account/stats"
      )
        .then((res) => res.json())
        .then((data) => {
          if (!data.error && data.stats && typeof data.stats === "object") {
            setStats(data.stats);
            setMaxShops(data.account_type === "basic" ? 10 : 500);
            setLast30(data.last30 ?? null);
          }
          setLoadingStats(false);
        })
        .catch(() => setLoadingStats(false));

      fetch("/api/orders?limit=5")
        .then((res) => res.json())
        .then((data) => {
          if (!data.error && Array.isArray(data.orders)) {
            setOrders(data.orders);
          }
          setLoadingOrders(false);
        })
        .catch(() => setLoadingOrders(false));

      fetch("/api/stripe/status")
        .then((res) => res.json())
        .then((data) => {
          if (data.configured !== false) {
            setStripeReady(Boolean(data.ready));
            setStripeKnown(true);
          }
        })
        .catch(() => {});

      fetch(
        "/api/shops"
      )
        .then((res) => res.json())
        .then((data) => {
          if (!data.error && Array.isArray(data.shops)) {
            setShops(data.shops);
          }
          setLoadingShops(false);
        })
        .catch(() => setLoadingShops(false));
    }
  }, [status, session?.user?.email, showPopup]);

  function formatUnixTimestamp(timestamp) {
    const date = new Date(Number(timestamp) * 1000);
    const pad = (n) => n.toString().padStart(2, "0");
    return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} at ${pad(
      date.getHours()
    )}:${pad(date.getMinutes())}`;
  }

  if (status === "loading") {
    return (
      <div className="flex items-center justify-center h-screen md:pl-72">
        <div className="loader"></div>
      </div>
    );
  }

  if (status === "unauthenticated") {
    return (
      <div className="flex items-center justify-center h-screen md:pl-72">
        <p className="text-white/40">Redirecting to Discord login...</p>
      </div>
    );
  }

  const earned = Number(stats.earned || 0);
  const firstRun = !loadingShops && shops.length === 0;
  const earnedLines = Array.isArray(stats.earned_by_currency) ? stats.earned_by_currency : [];

  return (
    <div className="min-h-screen px-6 pb-16 pt-20 md:pl-72 md:pt-10">
      <div
        className={`mx-auto flex w-full max-w-5xl flex-col gap-4 transition-[opacity,transform] duration-500 ${
          mounted ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
        }`}
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs tracking-[0.3em] text-purple-500">DASHBOARD</p>
            <h1 className="mt-3 text-3xl font-black text-white">
              Hello, {session?.user?.name}
            </h1>
          </div>
          <Link
            href="/app/new"
            className={`qs-press rounded-xl bg-purple px-4 py-2.5 text-sm font-bold text-white hover:bg-purple-500 ${focusRing}`}
          >
            <FontAwesomeIcon icon={faPlus} className="mr-2 text-xs" /> New shop
          </Link>
        </div>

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
              <Link href="/app/new" className={`${primaryButton} qs-press group px-5 py-2.5`}>
                Create your shop
                <FontAwesomeIcon icon={faArrowRight} className="text-xs transition-transform duration-300 group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
              </Link>
            }
          />
        )}

        {!stripeReady && !loadingShops && !firstRun && (
          <Link
            href="/app/wallet"
            className={`qs-rise qs-press group flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-purple-500/40 bg-[#0d0d0f] p-6 hover:border-purple-500 ${focusRing}`}
          >
            <div className="flex min-w-0 items-center gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-2xl text-white" aria-hidden="true">
                <FontAwesomeIcon icon={faStripe} />
              </span>
              <div className="min-w-0">
                <p className="font-bold text-white">Connect Stripe to start getting paid</p>
                <p className="mt-1 text-sm font-medium text-white/40">
                  Your shops cannot take payments until your Stripe account is connected.
                </p>
              </div>
            </div>
            <span className="flex items-center gap-2 text-sm font-bold text-purple-400 transition-colors duration-200 group-hover:text-white">
              Set up payments
              <FontAwesomeIcon icon={faArrowRight} className="text-xs transition-transform duration-300 group-hover:translate-x-0.5 motion-reduce:transition-none" />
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
          <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8 text-sm font-medium text-white/40">
            Couldn&apos;t fetch statistics.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatTile
              label="YOUR SHOPS"
              value={`${stats.shops ?? 0}/${maxShops}`}
              hint={
                stats.shared_shops
                  ? `+ ${stats.shared_shops} shared with you`
                  : maxShops === 10
                    ? "Upgrade to Pro for unlimited shops"
                    : "Pro plan"
              }
              progress={maxShops ? (stats.shops ?? 0) / maxShops : 0}
            />
            <StatTile
              label="PRODUCTS SOLD"
              value={stats.products_sold ?? 0}
              hint="All time"
              progress={Math.min(1, (stats.products_sold ?? 0) / 500)}
            />
            <StatTile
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
              progress={1}
            />
          </div>
        )}

        {last30 && (
          <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-6 sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">LAST {last30.days} DAYS</p>
                <p className="mt-2 flex items-center gap-3 text-3xl font-black text-white">
                  {last30.currency ? formatMoney(last30.revenue, last30.currency) : "No sales yet"}
                  <Trend change={last30.revenueChange} />
                </p>
                <p className="mt-2 text-sm font-medium text-white/40">
                  Across your shops. The breakdown is under the chart.
                </p>
              </div>

              {last30.ordersChange != null && (
                <p className="font-mono text-xs text-white/30">
                  orders <Trend change={last30.ordersChange} /> vs the {last30.days} days before
                </p>
              )}
            </div>

            <div className="mt-6">
              <SalesChart series={last30.series} currency={last30.currency || "PLN"} />
            </div>

            {last30.otherCurrencies?.length > 0 && (
              <p className="mt-4 text-xs font-medium text-white/30">
                Shown in {last30.currency}. Also earned{" "}
                {last30.otherCurrencies
                  .map((c) => formatMoney(c.revenue, c.currency))
                  .join(", ")}{" "}
                in this period - open a shop to see its own chart.
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8 lg:col-span-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-white">
                Your shops{" "}
                <span className="ml-1 font-mono text-sm font-normal text-white/30">
                  {stats.shops ?? 0}/{maxShops}
                </span>
              </h2>
            </div>

            <div className="mt-6 grid max-h-96 gap-2 overflow-y-auto">
              {loadingShops && (
                <>
                  <RowSkeleton />
                  <RowSkeleton />
                </>
              )}
              {!loadingShops && shops.length === 0 && (
                <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-white/10 px-4 py-8 text-center">
                  <p className="text-sm font-medium text-white/30">You have no shops yet.</p>
                  <Link href="/app/new" className={`rounded text-xs font-bold text-purple-300 transition-colors duration-200 hover:text-white ${focusRing}`}>
                    Create your first shop
                  </Link>
                </div>
              )}
              {shops.map((shop) => (
                <Link
                  key={shop.id}
                  href={`/app/shop/${shop.id}`}
                  className="group flex items-center gap-4 rounded-xl border border-white/10 bg-white/5 p-4 transition-colors duration-200 hover:border-purple-500/40"
                >
                  <Image
                    src={shop.logo ? `/api/image/?url=${encodeURIComponent(shop.logo)}` : "/logo-2.png"}
                    width={40}
                    height={40}
                    alt=""
                    className="h-10 w-10 rounded-full object-cover"
                    unoptimized={!!shop.logo}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 truncate font-bold text-white">
                      {shop.name}
                      {shop.owned === false && (
                        <span className="shrink-0 rounded-full border border-white/10 px-2 py-0.5 text-[10px] font-bold text-white/40">
                          SHARED
                        </span>
                      )}
                    </p>
                    <p className="truncate font-mono text-xs text-white/30">{shop.id}</p>
                  </div>
                  <span className="flex items-center gap-2 text-sm font-bold text-white/50 transition-colors duration-200 group-hover:text-purple-500">
                    Manage
                    <FontAwesomeIcon icon={faArrowRight} className="text-xs transition-[color,translate] duration-300 group-hover:translate-x-1" />
                  </span>
                </Link>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8 lg:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-white">Last orders</h2>
              <Link
                href="/app/orders"
                className="text-sm font-bold text-white/50 transition-colors duration-200 hover:text-purple-500"
              >
                See all
              </Link>
            </div>

            <div className="mt-6 grid gap-2">
              {loadingOrders && (
                <>
                  <RowSkeleton />
                  <RowSkeleton />
                </>
              )}
              {!loadingOrders && orders.length === 0 && (
                <p className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm font-medium text-white/30">
                  No orders yet.
                </p>
              )}
              {orders.map((order) => (
                <Link
                  key={order.id}
                  href={`/app/shop/${order.shop_id}/orders/${order.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-4 transition-colors duration-200 hover:border-purple-500/40"
                >
                  <span className="flex min-w-0 items-center gap-2 font-mono text-xs text-white/40">
                    <FontAwesomeIcon icon={faClock} />
                    <span className="truncate">{formatUnixTimestamp(order.date)}</span>
                  </span>
                  <span className="shrink-0 font-bold text-white">
                    {formatMoney(order.price, order.currency)}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
