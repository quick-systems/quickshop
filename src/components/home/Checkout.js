import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faStripe } from "@fortawesome/free-brands-svg-icons";
import { faBuildingColumns, faPercent, faServer, faWallet } from "@fortawesome/free-solid-svg-icons";

import { SectionHead } from "@/components/home/parts";
import Shop from "@/components/home/Shop";
import { fill } from "@/content/home/copy";
import { PLAN_IDS, formatPercent, planCatalog } from "@/lib/plans";

const FLOW_ICONS = [faStripe, faWallet, faServer, faBuildingColumns];

/** The one place the page explains where a payment goes: Stripe, the seller's account, the server, the bank. */
function MoneyFlow({ t }) {
  const catalog = planCatalog();
  const fees = PLAN_IDS.map((id) => `${catalog[id].name} ${formatPercent(catalog[id].feePercent)}`).join(" · ");
  return (
    <div className="mx-auto mt-16 max-w-6xl px-3 sm:mt-20 sm:px-6">
      <h3 className="px-2 text-center text-2xl font-semibold tracking-[-0.03em] text-white sm:text-[1.9rem]" data-reveal="fade">
        {t.title}
      </h3>
      <ol className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-reveal-stagger>
        {t.steps.map((step, index) => (
          <li key={step.title} className="qs-flow-step qs-card qs-lift relative grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 rounded-2xl p-5 sm:flex sm:flex-col">
            <span
              className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 ${
                index === 0 ? "bg-[#635bff]/15 text-lg text-[#a5a0ff] ring-[#635bff]/35" : "bg-white/[0.05] text-[14px] text-white/75 ring-white/10"
              }`}
            >
              <FontAwesomeIcon icon={FLOW_ICONS[index]} aria-hidden="true" />
            </span>
            <div className="sm:mt-4">
              <p className="text-[15px] font-semibold text-white">{step.title}</p>
              <p className="mt-1 text-sm font-medium leading-relaxed text-white/50">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-3 flex items-start justify-center gap-2.5 rounded-2xl bg-purple-500/[0.06] px-4 py-3 text-[13px] font-medium leading-relaxed text-purple-100/75 ring-1 ring-inset ring-purple-400/20 sm:items-center" data-reveal="fade">
        <FontAwesomeIcon icon={faPercent} className="mt-[3px] shrink-0 text-[11px] text-purple-300 sm:mt-0" aria-hidden="true" />
        {fill(t.fee, { fees })}
      </p>
    </div>
  );
}

/** What a player does: browse, cart, Stripe Checkout, delivered; then where the money goes. */
export default function Checkout({ products, currency, t, money }) {
  return (
    <section id="checkout" aria-labelledby="checkout-title" className="qs-band relative isolate scroll-mt-16 py-16 sm:py-24">
      <div className="qs-section-light qs-checkout-light" data-scroll aria-hidden="true" />
      <SectionHead id="checkout-title" eyebrow={t.eyebrow} title={t.title} sub={t.sub} />
      <Shop products={products} currency={currency} t={t} />
      <MoneyFlow t={money} />
    </section>
  );
}
