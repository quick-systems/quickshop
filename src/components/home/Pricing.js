"use client";

import Link from "next/link";
import { Fragment, useId, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowsRotate, faCheck, faChevronDown, faMinus, faStore, faServer, faBoxOpen, faUsers, faChartLine } from "@fortawesome/free-solid-svg-icons";
import { faStripeS } from "@fortawesome/free-brands-svg-icons";

import { usePlanCurrency } from "@/components/PlanCurrencySwitch";
import { focusRing } from "@/components/dash/ui";
import { SectionHead } from "@/components/home/parts";
import { fill, plural } from "@/content/home/copy";
import { PLAN_CURRENCIES, PLAN_IDS, formatPercent, formatPlanAmount, planCatalog } from "@/lib/plans";

const CATALOG = planCatalog();
// Free opens a store; a paid plan goes through sign-in to the plan page, where Stripe checkout starts.
const PLAN_HREF = {
  BASIC: "/app/new",
  PRO: "/app/account/change-plan",
  NETWORK: "/app/account/change-plan",
};

/**
 * Every row of the comparison table, grouped, each value read from the plan catalog. A boolean draws a check or a
 * dash; a string is shown as it is.
 */
export function comparisonGroups(t, currency, catalog = CATALOG) {
  const c = t.compare;
  const count = (value) => (value == null ? c.unlimited : String(value));
  const feature = (key) => (plan) => plan.features[key] === true;
  const all = () => true;
  return [
    ["selling", [
      ["stores", (plan) => count(plan.limits.shops)],
      ["servers", (plan) => count(plan.limits.serversPerShop)],
      ["products", (plan) => count(plan.limits.activeProductsPerShop)],
      ["checkout", all],
      ["codes", all],
      ["variants", feature("advancedProducts")],
      ["scheduled", feature("scheduledPromotions")],
      ["advancedCodes", feature("advancedCoupons")],
    ]],
    ["design", [
      ["themes", all],
      ["announcement", all],
      ["premiumThemes", feature("premiumThemes")],
      ["domain", feature("customDomain")],
      ["widgets", feature("advancedAppearance")],
      ["branding", feature("branding")],
      ["css", feature("customCss")],
    ]],
    ["growth", [
      ["charts", (plan) => fill(c.days, { n: plan.analyticsDays })],
      ["reports", feature("advancedAnalytics")],
      ["exports", feature("exports")],
      ["api", feature("apiAccess")],
    ]],
    ["team", [
      ["members", (plan) => (plan.limits.teamMembers ? String(plan.limits.teamMembers) : c.ownerOnly)],
      ["roles", feature("advancedRoles")],
      ["network", feature("networkManagement")],
    ]],
    ["support", [
      ["docs", all],
      ["priority", feature("prioritySupport")],
    ]],
    ["fees", [
      ["price", (plan) => formatPlanAmount(plan.prices[currency] ?? 0, currency)],
      ["fee", (plan) => formatPercent(plan.feePercent)],
      ["stripe", () => c.paidToStripe],
    ]],
  ].map(([group, rows]) => ({
    id: group,
    title: c.groups[group],
    rows: rows.map(([key, value]) => ({ key, label: c.rows[key], values: PLAN_IDS.map((id) => value(catalog[id])) })),
  }));
}

/** The plan's limits as short lines, in the page's language. */
function limitLines(t, plan, lang) {
  const l = t.limits;
  const n = (count, forms) => fill(plural(count, forms, lang), { n: count });
  const { shops, serversPerShop, activeProductsPerShop, teamMembers } = plan.limits;
  const lines = [];
  if (shops == null && serversPerShop == null && activeProductsPerShop == null) {
    lines.push({ icon: faStore, text: l.unlimited });
  } else {
    lines.push({ icon: faStore, text: n(shops, l.stores) });
    lines.push({ icon: faServer, text: n(serversPerShop, l.servers) });
    lines.push({ icon: faBoxOpen, text: n(activeProductsPerShop, l.products) });
  }
  lines.push({ icon: faUsers, text: teamMembers ? n(teamMembers, l.members) : l.ownerOnly });
  lines.push({ icon: faChartLine, text: fill(l.charts, { n: plan.analyticsDays }) });
  return lines;
}

function Cell({ value, t }) {
  if (value === true) {
    return (
      <>
        <FontAwesomeIcon icon={faCheck} className="text-[13px] text-purple-300" aria-hidden="true" />
        <span className="sr-only">{t.compare.included}</span>
      </>
    );
  }
  if (value === false) {
    return (
      <>
        <FontAwesomeIcon icon={faMinus} className="text-[11px] text-white/20" aria-hidden="true" />
        <span className="sr-only">{t.compare.notIncluded}</span>
      </>
    );
  }
  return <span className="font-semibold text-white/85 tabular-nums">{value}</span>;
}

function ComparisonTable({ t, currency, id }) {
  const groups = comparisonGroups(t, currency);
  return (
    <div id={id} className="qs-price-table overflow-x-auto rounded-[24px]">
      <table className="w-full min-w-[620px] border-collapse text-left text-[14px]">
        <caption className="sr-only">{t.compare.caption}</caption>
        <thead>
          <tr className="border-b border-white/[0.08]">
            <th scope="col" className="sticky left-0 z-[1] bg-[#0b0b0f] px-4 py-4 text-[11px] font-bold uppercase tracking-[0.12em] text-white/40 sm:px-6">
              {t.compare.feature}
            </th>
            {PLAN_IDS.map((planId) => (
              <th key={planId} scope="col" className={`w-[22%] px-3 py-4 text-center text-[15px] font-semibold ${planId === "PRO" ? "text-purple-200" : "text-white"}`}>
                {CATALOG[planId].name}
              </th>
            ))}
          </tr>
        </thead>
        {groups.map((group) => (
          <tbody key={group.id}>
            <tr>
              <th scope="colgroup" colSpan={PLAN_IDS.length + 1} className="sticky left-0 bg-[#0b0b0f] px-4 pb-2 pt-6 text-[11px] font-bold uppercase tracking-[0.12em] text-purple-300/80 sm:px-6">
                {group.title}
              </th>
            </tr>
            {group.rows.map((row) => (
              <tr key={row.key} className="border-t border-white/[0.05]">
                <th scope="row" className="sticky left-0 z-[1] bg-[#0b0b0f] px-4 py-3 font-medium text-white/65 sm:px-6">
                  {row.label}
                </th>
                {row.values.map((value, index) => (
                  <td key={PLAN_IDS[index]} className={`px-3 py-3 text-center ${PLAN_IDS[index] === "PRO" ? "bg-purple-500/[0.05]" : ""}`}>
                    <Cell value={value} t={t} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}

/**
 * The three plans with their exact price and platform fee, what each unlocks, and the full comparison read from the
 * plan catalog. On the homepage the comparison opens on request; the pricing pages show it open.
 */
export default function Pricing({ t, lang, expanded = false }) {
  const tableId = useId();
  const [detected, setCurrency] = usePlanCurrency();
  const [picked, setPicked] = useState(false);
  const [open, setOpen] = useState(expanded);
  const currency = picked ? detected : lang === "pl" ? "PLN" : detected;
  const shown = expanded || open;

  return (
    <section id="pricing" aria-labelledby="pricing-title" className="qs-band relative scroll-mt-16 py-16 sm:py-24">
      <SectionHead id="pricing-title" eyebrow={t.eyebrow} title={t.title} sub={t.sub} />

      <div className="relative mx-auto mt-10 max-w-6xl px-4 sm:mt-12 sm:px-6">
        <div className="flex justify-center" data-reveal="fade">
          <div role="group" aria-label={t.currency} className="inline-flex rounded-full border border-white/10 bg-white/[0.03] p-1">
            {PLAN_CURRENCIES.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => {
                  setPicked(true);
                  setCurrency(code);
                }}
                aria-pressed={currency === code}
                className={`h-8 w-16 cursor-pointer rounded-full font-mono text-xs font-bold transition-colors duration-200 ${currency === code ? "bg-white text-black" : "text-white/45 hover:text-white/80"} ${focusRing}`}
              >
                {code}
              </button>
            ))}
          </div>
        </div>

        <ul className="mt-8 grid gap-3 sm:mt-10 md:grid-cols-3 md:gap-4" data-reveal-stagger>
          {PLAN_IDS.map((id) => {
            const plan = CATALOG[id];
            const pro = id === "PRO";
            const price = plan.prices[currency] ?? 0;
            return (
              <li key={id} className={`qs-price-card relative flex flex-col rounded-[24px] p-5 sm:p-6 ${pro ? "qs-price-best" : ""}`}>
                <div className="flex min-h-6 items-center justify-between gap-3">
                  <h3 className="text-lg font-semibold text-white">{plan.name}</h3>
                  {pro && <span className="rounded-full bg-purple-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em] text-purple-200 ring-1 ring-purple-400/35">{t.growing}</span>}
                </div>
                <p className="mt-2 min-h-10 text-[14px] font-medium leading-snug text-white/50">{t.tagline[id]}</p>

                <p className="mt-5 flex items-baseline gap-2">
                  <span className="text-5xl font-semibold leading-none tracking-[-0.05em] text-white tabular-nums">{formatPlanAmount(price, currency)}</span>
                  <span className="text-sm font-medium text-white/45">{t.perMonth}</span>
                </p>
                <p className="mt-2 text-[13px] font-medium text-white/45">{price === 0 ? t.noCard : t.billed}</p>

                <div className={`mt-5 flex items-baseline gap-2 rounded-xl px-3.5 py-3 ${pro ? "bg-purple-500/15 ring-1 ring-purple-400/30" : "bg-white/[0.03] ring-1 ring-white/[0.06]"}`}>
                  <span className="text-2xl font-semibold tracking-tight text-white tabular-nums">{formatPercent(plan.feePercent)}</span>
                  <span className="text-[13px] font-medium text-white/55">{t.fee}</span>
                </div>

                <ul className="mt-5 grid gap-2">
                  {limitLines(t, plan, lang).map((line) => (
                    <li key={line.text} className="flex items-start gap-2.5 text-[14px] font-medium text-white/75">
                      <FontAwesomeIcon icon={line.icon} className="mt-[3px] w-3.5 shrink-0 text-[12px] text-white/35" aria-hidden="true" />
                      {line.text}
                    </li>
                  ))}
                </ul>

                <p className="mt-5 border-t border-white/[0.07] pt-4 text-[11px] font-bold uppercase tracking-[0.12em] text-white/40">{t.unlocksTitle[id]}</p>
                <ul className="mt-3 grid gap-2.5">
                  {t.unlocks[id].map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-[14px] font-medium leading-snug text-white/80">
                      <FontAwesomeIcon icon={faCheck} className="mt-[3px] shrink-0 text-[11px] text-purple-300" aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>

                <span className="min-h-6 flex-1" aria-hidden="true" />
                <Link
                  href={PLAN_HREF[id]}
                  className={`qs-cta inline-flex h-11 w-full items-center justify-center rounded-xl text-sm font-semibold ${pro ? "qs-cta-primary" : "qs-cta-ghost"} ${focusRing}`}
                >
                  {t.cta[id]}
                </Link>
              </li>
            );
          })}
        </ul>

        <ul className="mx-auto mt-6 flex max-w-3xl flex-col items-center gap-2 text-center text-[14px] font-medium text-white/60 sm:flex-row sm:justify-center sm:gap-6" data-reveal="fade">
          <li className="flex items-center gap-2">
            <FontAwesomeIcon icon={faStripeS} className="text-[12px] text-white/40" aria-hidden="true" />
            {t.stripe}
          </li>
          <li className="flex items-center gap-2">
            <FontAwesomeIcon icon={faArrowsRotate} className="text-[12px] text-white/40" aria-hidden="true" />
            {t.renews}
          </li>
        </ul>

        <div className="mt-12 sm:mt-14">
          {expanded ? (
            <h3 className="mb-5 text-center text-2xl font-semibold tracking-[-0.03em] text-white sm:text-3xl">{t.compare.title}</h3>
          ) : (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setOpen((value) => !value)}
                aria-expanded={shown}
                aria-controls={tableId}
                className={`qs-cta qs-cta-ghost inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl px-5 text-sm font-semibold ${focusRing}`}
              >
                {shown ? t.compare.hide : t.compare.show}
                <FontAwesomeIcon icon={faChevronDown} className={`text-[11px] transition-transform duration-300 motion-reduce:transition-none ${shown ? "rotate-180" : ""}`} aria-hidden="true" />
              </button>
            </div>
          )}
          {shown ? (
            <div className={expanded ? "" : "qs-fade mt-6"}>
              <ComparisonTable t={t} currency={currency} id={tableId} />
              <p className="mx-auto mt-4 max-w-3xl text-center text-[13px] font-medium leading-relaxed text-white/40">{t.compare.fairUse}</p>
            </div>
          ) : (
            <div id={tableId} hidden />
          )}
        </div>
        <p className="mx-auto mt-6 max-w-2xl text-center text-sm font-medium leading-relaxed text-white/40">{t.note}</p>
      </div>
    </section>
  );
}
