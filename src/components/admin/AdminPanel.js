"use client";

import { useRouter } from "next/navigation";
import { formatMoney } from "@/lib/currencies";
import { isPaidPlan, planLabel } from "@/lib/plans";
import { Badge, PageHeader, StatCard, labelClass, panelClass, secondaryButton } from "@/components/dash/ui";

const Card = ({ label, value, sub, accent = false }) => <StatCard label={label} value={accent ? <span className="text-purple-300">{value}</span> : value} hint={sub} />;

const Section = ({ title, note, children }) => (
  <section className="mt-12">
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 className="text-lg font-bold text-white">{title}</h2>
      {note ? <p className="text-xs font-medium text-white/35">{note}</p> : null}
    </div>
    <div className="mt-4">{children}</div>
  </section>
);

const tableBox = `overflow-x-auto ${panelClass}`;
const thead = `border-b border-white/10 ${labelClass}`;
const signOutButton = secondaryButton.replace("hover:border-purple-500/40 hover:text-white", "hover:border-red-500/40 hover:text-red-300");

const STATUS = {
  refunded: { tone: "danger", label: "Refunded" },
  delivered: { tone: "success", label: "Delivered" },
  pending: { tone: "warning", label: "Pending" },
};

const PlanBadge = ({ plan, granted }) => <Badge tone={isPaidPlan(plan) ? "pro" : "free"}>{planLabel({ plan, granted })}</Badge>;

const orderStatus = (order) => STATUS[order.refundedAt ? "refunded" : order.delivered ? "delivered" : "pending"];

const CurrencyTable = ({ rows, empty = "Nothing yet" }) => {
  if (!rows.length) return <p className="text-sm font-medium text-white/40">{empty}</p>;

  return (
    <div className={tableBox}>
      <table className="w-full min-w-[520px] text-left text-sm">
        <thead className={thead}>
          <tr>
            <th className="px-5 py-3 font-normal">CURRENCY</th>
            <th className="px-5 py-3 font-normal">ORDERS</th>
            <th className="px-5 py-3 font-normal">GROSS</th>
            <th className="px-5 py-3 font-normal">YOUR FEES</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {rows.map((row) => (
            <tr key={row.currency}>
              <td className="px-5 py-3 font-mono text-white/70">{row.currency}</td>
              <td className="px-5 py-3 text-white/60">{row.count}</td>
              <td className="px-5 py-3 text-white/60">{formatMoney(row.gross, row.currency)}</td>
              <td className="px-5 py-3 font-bold text-purple-300">
                {formatMoney(row.fees, row.currency)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const when = (value) =>
  new Date(value).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

export default function AdminPanel({ stats }) {
  const router = useRouter();

  async function signOut() {
    await fetch("/api/admin/login", { method: "DELETE" });
    router.push("/");
  }

  const { fees, subscriptions, orders, users, inventory, sellers, withdrawals } = stats;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-10 sm:px-6">
      <PageHeader
        eyebrow="QUICKSHOP ADMIN"
        title="Stats"
        description={`Generated ${when(stats.generatedAt)}`}
        actions={
          <>
            <a href="/admin/themes" className={secondaryButton}>
              Themes
            </a>
            <button type="button" onClick={() => router.refresh()} className={secondaryButton}>
              Refresh
            </button>
            <button type="button" onClick={signOut} className={signOutButton}>
              Sign out
            </button>
          </>
        }
      />

      <Section
        title="Subscription income"
        note="An estimate at PLN list prices. Plans are billed in PLN, EUR or USD, so Stripe has the exact figures"
      >
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Card
            label="MRR, ESTIMATE"
            value={formatMoney(subscriptions.mrrEstimatePln, "PLN")}
            sub={`${subscriptions.proCount} x ${subscriptions.pricesPln.pro} + ${subscriptions.networkCount} x ${subscriptions.pricesPln.network} PLN`}
            accent
          />
          <Card label="PRO ACCOUNTS" value={subscriptions.proCount} />
          <Card label="NETWORK ACCOUNTS" value={subscriptions.networkCount} />
          <Card
            label="PAID WITHOUT SUB ID"
            value={subscriptions.withoutSubscriptionId}
            sub={
              subscriptions.withoutSubscriptionId
                ? "Comped, or a webhook was missed"
                : "All paid accounts traced to Stripe"
            }
          />
        </div>
      </Section>

      <Section
        title="Platform fees"
        note="Per currency. Never converted, so nothing here is an invented rate"
      >
        <div className="space-y-6">
          <div>
            <p className={`mb-2 ${labelClass}`}>ALL TIME</p>
            <CurrencyTable rows={fees.allTime} empty="No completed orders yet" />
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div>
              <p className={`mb-2 ${labelClass}`}>LAST 30 DAYS</p>
              <CurrencyTable rows={fees.last30} empty="Nothing in 30 days" />
            </div>
            <div>
              <p className={`mb-2 ${labelClass}`}>LAST 7 DAYS</p>
              <CurrencyTable rows={fees.last7} empty="Nothing in 7 days" />
            </div>
            <div>
              <p className={`mb-2 ${labelClass}`}>TODAY</p>
              <CurrencyTable rows={fees.today} empty="Nothing today" />
            </div>
          </div>
        </div>
      </Section>

      <Section title="Orders">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Card label="COMPLETED" value={orders.live} />
          <Card
            label="REFUNDED"
            value={orders.refunded}
            sub={
              orders.total ? `${((orders.refunded / orders.total) * 100).toFixed(1)}% of all` : null
            }
          />
          <Card
            label="UNDELIVERED"
            value={orders.undelivered}
            sub={orders.undelivered ? "Server offline, or a dead credential" : "All handed out"}
          />
          <Card
            label="PENDING PAYOUTS"
            value={withdrawals.pendingCount}
            sub={
              withdrawals.pendingCount
                ? `${withdrawals.pendingAmount.toFixed(2)} owed from before Connect`
                : "Nothing owed manually"
            }
          />
        </div>

        {orders.refunded > 0 ? (
          <div className="mt-6">
            <p className={`mb-2 ${labelClass}`}>
              REFUNDED VALUE
            </p>
            <CurrencyTable rows={orders.refundedValue} />
          </div>
        ) : null}
      </Section>

      <Section title="Sellers" note="Top 20 by completed orders">
        {sellers.length ? (
          <div className={tableBox}>
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className={thead}>
                <tr>
                  <th className="px-5 py-3 font-normal">SELLER</th>
                  <th className="px-5 py-3 font-normal">PLAN</th>
                  <th className="px-5 py-3 font-normal">ORDERS</th>
                  <th className="px-5 py-3 font-normal">GROSS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {sellers.map((seller) => (
                  <tr key={seller.id}>
                    <td className="px-5 py-3">
                      <span className="font-semibold text-white">{seller.name || "Unnamed"}</span>
                      <span className="ml-2 text-xs text-white/40">{seller.email}</span>
                    </td>
                    <td className="px-5 py-3">
                      <PlanBadge plan={seller.plan} granted={seller.granted} />
                    </td>
                    <td className="px-5 py-3 text-white/60">{seller.count}</td>
                    <td className="px-5 py-3 text-white/60">
                      {seller.gross.map((g) => formatMoney(g.amount, g.currency)).join(" / ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm font-medium text-white/40">No orders yet</p>
        )}
      </Section>

      <Section title="Accounts">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
          <Card label="TOTAL" value={users.total} />
          <Card label="PAID" value={users.pro + users.network} sub={`${users.pro} Pro, ${users.network} Network`} accent />
          <Card label="FREE" value={users.basic} />
          <Card
            label="STRIPE READY"
            value={users.stripeConnected}
            sub={`${users.neverConnected} cannot sell`}
          />
          <Card label="NEW / 30D" value={users.new30} sub={`${users.new7} in 7 days`} />
          <Card label="FEE OVERRIDES" value={users.withFeeOverride} sub="Custom deals" />
        </div>
      </Section>

      <Section title="What exists">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
          <Card
            label="SHOPS"
            value={inventory.shops}
            sub={
              inventory.unfinishedShops
                ? `${inventory.unfinishedShops} never finished setup`
                : "All set up"
            }
          />
          <Card label="PRODUCTS" value={inventory.products} />
          <Card label="CATEGORIES" value={inventory.categories} />
          <Card label="PROMO CODES" value={inventory.promoCodes} />
          <Card
            label="VOUCHERS"
            value={inventory.vouchers}
            sub={`${inventory.redeemedVouchers} redeemed`}
          />
          <Card label="PLUGIN KEYS" value={inventory.credentials} />
        </div>
      </Section>

      <Section title="Recent orders" note="Last 15, newest first">
        {orders.recent.length ? (
          <div className={tableBox}>
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className={thead}>
                <tr>
                  <th className="px-5 py-3 font-normal">WHEN</th>
                  <th className="px-5 py-3 font-normal">ITEM</th>
                  <th className="px-5 py-3 font-normal">SHOP</th>
                  <th className="px-5 py-3 font-normal">BUYER</th>
                  <th className="px-5 py-3 font-normal">AMOUNT</th>
                  <th className="px-5 py-3 font-normal">STATUS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {orders.recent.map((order) => (
                  <tr key={order.id}>
                    <td className="px-5 py-3 font-mono text-xs text-white/40">
                      {when(order.createdAt)}
                    </td>
                    <td className="px-5 py-3 text-white">{order.productName}</td>
                    <td className="px-5 py-3 text-xs text-white/40">
                      {order.shop?.name ?? "deleted"}
                    </td>
                    <td className="px-5 py-3 text-xs text-white/40">
                      {order.nickname || order.customerEmail || "unknown"}
                    </td>
                    <td className="px-5 py-3 text-white/70">
                      {formatMoney(order.price, order.currency)}
                    </td>
                    <td className="px-5 py-3">
                      <Badge tone={orderStatus(order).tone}>{orderStatus(order).label}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm font-medium text-white/40">No orders yet</p>
        )}
      </Section>

      <Section title="Newest accounts" note="Last 10">
        <div className={tableBox}>
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className={thead}>
              <tr>
                <th className="px-5 py-3 font-normal">JOINED</th>
                <th className="px-5 py-3 font-normal">NAME</th>
                <th className="px-5 py-3 font-normal">EMAIL</th>
                <th className="px-5 py-3 font-normal">PLAN</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {users.recent.map((user) => (
                <tr key={user.id}>
                  <td className="px-5 py-3 font-mono text-xs text-white/40">
                    {when(user.createdAt)}
                  </td>
                  <td className="px-5 py-3 text-white">{user.name || "Unnamed"}</td>
                  <td className="px-5 py-3 text-xs text-white/40">{user.email}</td>
                  <td className="px-5 py-3">
                    <PlanBadge plan={user.plan} granted={user.granted} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <p className="mt-14 text-xs font-medium text-white/30">
        Read only. Refunds, payouts and account changes happen in Stripe or the database, both of
        which keep an audit trail this page would not, and plans are granted in the quickpay admin.
        Accounts are shared with quickpay, so the figures here cover quickshop orders only.
      </p>
    </div>
  );
}
