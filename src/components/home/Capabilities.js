import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faStripe } from "@fortawesome/free-brands-svg-icons";
import {
  faArrowRight,
  faBuildingColumns,
  faChartLine,
  faCheck,
  faCreditCard,
  faFileInvoice,
  faGlobe,
  faSignal,
  faTicket,
  faUsers,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";

import LanguageCycle from "@/components/home/LanguageCycle";
import { SectionHead, tile, tileText, tileTitle } from "@/components/home/parts";
import { CURRENCIES } from "@/lib/currencies";
import { LOCALES } from "@/lib/locales";
import { paymentMethodLabel } from "@/lib/payment-methods";
import { formatPercent, planCatalog } from "@/lib/plans";

const CATALOG = planCatalog();

const METHODS = ["card", "apple_pay", "google_pay", "blik", "p24", "ideal", "bancontact"].map(paymentMethodLabel);

const PLATFORMS = [
  { name: "Spigot", note: "1.8.8 to latest" },
  { name: "Paper", note: "1.8.8 to latest" },
  { name: "Folia", note: "Region schedulers" },
  { name: "Velocity", note: "3.3 and newer" },
  { name: "BungeeCord", note: "Through backends" },
  { name: "Waterfall", note: "Through backends" },
];

const MORE = [
  { icon: faGlobe, title: "Your own domain", text: "Open the store on a domain you own. The HTTPS certificate is issued for you on the first visit." },
  { icon: faUsers, title: "Staff by Discord username", text: "Invite your team by Discord username or email. They run the shop, your payouts stay yours." },
  { icon: faTicket, title: "Promo codes and vouchers", text: "Discount codes with use limits and end dates, and voucher codes that deliver an item for free." },
  { icon: faChartLine, title: "Sales analytics", text: "Revenue and paid orders over 7 to 365 days, compared with the period before." },
  { icon: faFileInvoice, title: "Receipts and invoices", text: "Buyers get a receipt by email, an invoice when you switch invoices on, and a credit note for every refund." },
  { icon: faSignal, title: "A store that feels alive", text: "Show your live player count, post announcements and thank your top buyers right on the store." },
];

const COMPARE = [
  { topic: "Where the money goes", usual: "Collected by the platform, paid out to you later", ours: "Charged on your own Stripe account and paid out on your schedule" },
  { topic: "Platform fee", usual: "A fixed cut of every sale", ours: `${formatPercent(CATALOG.BASIC.feePercent)} on Free, ${formatPercent(CATALOG.PRO.feePercent)} on Pro, ${formatPercent(CATALOG.NETWORK.feePercent)} on Network` },
  { topic: "Payment methods", usual: "A short, fixed list", ours: "Whatever your Stripe account offers, like BLIK, iDEAL and Apple Pay" },
  { topic: "Store language", usual: "Mostly English", ours: `${LOCALES.length} languages, Stripe checkout included` },
  { topic: "Moving your catalog", usual: "Rebuilt product by product", ours: "Imported from Tebex or CraftingStore" },
];

function MoneyFlow() {
  const nodes = [
    { icon: faCreditCard, label: "Player pays", note: "Stripe Checkout" },
    { icon: faStripe, label: "Your Stripe", note: "Charged on your account", accent: true },
    { icon: faBuildingColumns, label: "Your bank", note: "On your payout schedule" },
  ];
  return (
    <div className="relative mt-10">
      <div aria-hidden="true" className="absolute left-[16%] right-[16%] top-7 hidden h-px bg-gradient-to-r from-white/10 via-purple-500/50 to-white/10 sm:block">
        <span className="qs-run h-1.5 w-10 rounded-full bg-gradient-to-r from-transparent via-purple-300 to-transparent shadow-[0_0_12px_rgba(192,132,252,0.9)]" />
        <span className="qs-run h-1.5 w-10 rounded-full bg-gradient-to-r from-transparent via-amber-200 to-transparent" style={{ "--d": "1400ms" }} />
      </div>
      <ol className="relative grid gap-3 sm:grid-cols-3 sm:gap-6">
        {nodes.map((node) => (
          <li key={node.label} className="flex items-center gap-3 sm:flex-col sm:text-center">
            <span
              className={`relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border text-xl ${
                node.accent
                  ? "border-[#635bff]/50 bg-[#635bff]/15 text-[#a59fff] shadow-[0_0_40px_-8px_rgba(99,91,255,0.8)]"
                  : "border-white/10 bg-[#111116] text-white/60"
              }`}
            >
              <FontAwesomeIcon icon={node.icon} aria-hidden="true" className={node.accent ? "text-3xl" : ""} />
            </span>
            <span>
              <span className="block text-sm font-semibold text-white">{node.label}</span>
              <span className="block text-xs font-medium text-white/40">{node.note}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function FeeBars() {
  const plans = ["BASIC", "PRO", "NETWORK"].map((id) => CATALOG[id]);
  const max = Math.max(...plans.map((plan) => plan.feePercent), 1);
  return (
    <div className="mt-8 flex h-40 items-end gap-3" data-reveal="fade">
      {plans.map((plan, index) => {
        const height = Math.max(6, (plan.feePercent / max) * 100);
        const best = plan.id === "NETWORK";
        return (
          <div key={plan.id} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
            <span className={`text-2xl font-semibold tabular-nums tracking-[-0.03em] ${best ? "text-purple-200" : "text-white"}`}>{formatPercent(plan.feePercent)}</span>
            <span
              className={`qs-grow w-full rounded-t-lg ${best ? "bg-gradient-to-t from-purple-700 to-purple-300 shadow-[0_0_30px_-6px_rgba(168,85,247,0.9)]" : "bg-gradient-to-t from-white/[0.06] to-white/20"}`}
              style={{ height: `${height}%`, "--i": index }}
            />
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/45">{plan.name}</span>
          </div>
        );
      })}
    </div>
  );
}

function Methods() {
  const row = (items, reverse) => (
    <div className="qs-marquee gap-2 pr-2" data-reverse={reverse ? "" : undefined} style={{ "--dur": "26s" }}>
      {[...items, ...items].map((label, index) => (
        <span key={`${label}-${index}`} aria-hidden={index >= items.length ? true : undefined} className="inline-flex h-10 shrink-0 items-center rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 text-sm font-semibold text-white/75">
          {label}
        </span>
      ))}
    </div>
  );
  return (
    <div className="qs-marquee-mask -mx-6 mt-8 flex flex-col gap-2 overflow-hidden sm:-mx-8">
      {row(METHODS, false)}
      {row([...METHODS].reverse(), true)}
    </div>
  );
}

export default function Capabilities({ languages }) {
  return (
    <section id="features" aria-labelledby="features-title" className="relative scroll-mt-24 px-5 py-24 sm:px-6 sm:py-28">
      <div className="mx-auto w-full max-w-6xl">
        <SectionHead
          id="features-title"
          eyebrow="Why quickshop"
          title={<>Your store. Your money. <span className="text-white/40">Your rules.</span></>}
          lead="The parts that usually cost you the most, done differently from day one."
        />

        <div className="mt-16 grid grid-cols-1 gap-4 lg:grid-cols-6" data-reveal-stagger>
          <article className={`${tile} lg:col-span-4`} data-spotlight>
            <p className="inline-flex rounded-full border border-purple-400/30 bg-purple-500/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-purple-200">The biggest difference</p>
            <h3 className={`mt-5 ${tileTitle} sm:text-2xl`}>Paid straight into your own Stripe account</h3>
            <p className={tileText}>
              Every sale is a charge on your Stripe account, not ours. Stripe pays your balance out to your bank on your own schedule, so there are no payout requests and no waiting on quickshop.
            </p>
            <MoneyFlow />
          </article>

          <article className={`${tile} lg:col-span-2`} data-spotlight>
            <h3 className={tileTitle}>Fees from 0%</h3>
            <p className={tileText}>The platform fee drops as you grow, down to nothing on Network. Stripe&apos;s own processing fees apply on every plan.</p>
            <FeeBars />
          </article>

          <article className={`${tile} lg:col-span-2`} data-spotlight>
            <h3 className={tileTitle}>The methods your players use</h3>
            <p className={tileText}>Switch on local methods in your Stripe dashboard and your checkout offers them.</p>
            <Methods />
            <p className="mt-4 text-xs font-medium text-white/35">And whatever else your Stripe account supports.</p>
          </article>

          <article className={`${tile} lg:col-span-4`} data-spotlight>
            <h3 className={tileTitle}>
              {LOCALES.length} languages, {CURRENCIES.length} currencies
            </h3>
            <p className={tileText}>Run your store in your players&apos; language, Stripe checkout included, and set prices in the currency they think in.</p>
            <div className="mt-8">
              <LanguageCycle languages={languages} />
            </div>
            <p className="mt-5 font-mono text-[11px] tracking-[0.12em] text-white/35">{CURRENCIES.map((currency) => currency.code).join("  ")}</p>
          </article>

          <article className={`${tile} lg:col-span-3`} data-spotlight>
            <h3 className={tileTitle}>One plugin for every server</h3>
            <p className={tileText}>
              A single jar runs on Spigot, Paper and Folia from 1.8.8 to the newest release, and on Velocity. Networks route each order to the right backend server. Players get their items even when they are offline, and every order runs exactly once.
            </p>
            <ul className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label="Supported platforms">
              {PLATFORMS.map((platform) => (
                <li key={platform.name} className="group flex items-center gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.02] px-2.5 py-2 transition-colors duration-300 hover:border-purple-400/40">
                  <span className="qs-slot h-7 w-7 font-pixel text-[11px] text-white/70 transition-colors duration-300 group-hover:text-purple-200" aria-hidden="true">
                    {platform.name.slice(0, 1)}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-semibold text-white">{platform.name}</span>
                    <span className="block truncate text-[11px] font-medium text-white/40">{platform.note}</span>
                  </span>
                </li>
              ))}
            </ul>
          </article>

          <article className={`${tile} lg:col-span-3`} data-spotlight>
            <h3 className={tileTitle}>Switch without starting over</h3>
            <p className={tileText}>Bring your packages over from Tebex or CraftingStore with their names, prices, descriptions and images.</p>
            <div className="mt-8 grid grid-cols-[1fr_auto_1fr] items-center gap-3" aria-hidden="true">
              <div className="flex flex-col gap-2">
                {["Tebex", "CraftingStore"].map((source) => (
                  <span key={source} className="flex h-11 items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.02] px-3 text-sm font-semibold text-white/60">
                    <span className="qs-slot h-6 w-6 font-pixel text-[10px]">{source.slice(0, 1)}</span>
                    {source}
                  </span>
                ))}
              </div>
              <span className="relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-purple-400/40 bg-purple-500/10 text-xs text-purple-200">
                <FontAwesomeIcon icon={faArrowRight} />
              </span>
              <div className="flex flex-col gap-1.5 rounded-xl border border-purple-400/30 bg-purple-500/[0.06] p-2" data-reveal-stagger>
                {["VIP rank", "MVP rank", "Epic key"].map((item) => (
                  <span key={item} className="flex items-center justify-between rounded-lg bg-black/30 px-2.5 py-1.5 text-xs font-semibold text-white/80">
                    {item}
                    <FontAwesomeIcon icon={faCheck} className="text-[10px] text-emerald-300" />
                  </span>
                ))}
              </div>
            </div>
          </article>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" data-reveal-stagger>
          {MORE.map((item) => (
            <article key={item.title} className="qs-panel qs-card-hover flex gap-4 p-6" data-spotlight>
              <span className="qs-slot qs-slot-accent h-10 w-10 text-sm" aria-hidden="true">
                <FontAwesomeIcon icon={item.icon} />
              </span>
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-white">{item.title}</h3>
                <p className="mt-1.5 text-sm font-medium leading-relaxed text-white/50">{item.text}</p>
              </div>
            </article>
          ))}
        </div>

        <div className="mt-24" data-reveal="up">
          <h3 className="text-center text-2xl font-semibold tracking-[-0.02em] text-white sm:text-3xl">The usual way, and the quickshop way</h3>
          <div className="qs-panel mx-auto mt-8 max-w-5xl overflow-hidden">
            <div className="hidden grid-cols-[1fr_1.2fr_1.4fr] gap-6 border-b border-white/[0.06] bg-white/[0.015] px-6 py-3 font-mono text-[11px] uppercase tracking-[0.12em] text-white/40 md:grid">
              <span />
              <span>The usual way</span>
              <span className="text-purple-300">quickshop</span>
            </div>
            <dl className="divide-y divide-white/[0.06]">
              {COMPARE.map((row) => (
                <div key={row.topic} className="qs-row grid grid-cols-1 gap-3 px-6 py-5 md:grid-cols-[1fr_1.2fr_1.4fr] md:items-center md:gap-6">
                  <dt className="text-sm font-semibold text-white">{row.topic}</dt>
                  <dd className="flex items-start gap-3 text-sm font-medium text-white/45">
                    <FontAwesomeIcon icon={faXmark} className="mt-1 w-3 shrink-0 text-xs text-white/25" aria-hidden="true" />
                    <span>
                      <span className="sr-only">The usual way: </span>
                      {row.usual}
                    </span>
                  </dd>
                  <dd className="flex items-start gap-3 text-sm font-semibold text-white">
                    <FontAwesomeIcon icon={faCheck} className="mt-1 w-3 shrink-0 text-xs text-purple-300" aria-hidden="true" />
                    <span>
                      <span className="sr-only">quickshop: </span>
                      {row.ours}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}

