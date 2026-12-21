"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheck } from "@fortawesome/free-solid-svg-icons";

import { usePlanCurrency } from "@/components/PlanCurrencySwitch";
import { focusRing } from "@/components/dash/ui";
import { SectionHead } from "@/components/home/parts";
import { fill } from "@/content/home/copy";
import { priceParts } from "@/lib/plan-view";
import { PLAN_CURRENCIES, PLAN_IDS, formatPercent, formatPlanAmount, planCatalog } from "@/lib/plans";

const CATALOG = planCatalog();
const PLAN_HREF = {
  BASIC: "/app/new",
  PRO: "/app/account/change-plan",
  NETWORK: "/app/account/change-plan",
};
// Monthly sales the slider covers, per plan currency, and where it starts.
const SALES_MAX = { PLN: 20000, EUR: 5000, USD: 5000 };
const START = 0.2;

/** What a month on a plan costs at a sales volume: the plan price plus its platform fee. Stripe's fees are separate. */
export function monthlyCost(plan, currency, sales) {
  const price = plan.prices[currency] ?? 0;
  const fee = Math.round(sales * plan.feePercent) / 100;
  return { price, fee, total: Math.round((price + fee) * 100) / 100 };
}

/** A number that eases from the last value to the next one. */
function Tween({ value, decimals = 0 }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      from.current = value;
      setShown(value);
      return undefined;
    }
    let frame = 0;
    const began = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - began) / 500);
      const next = start + (value - start) * (1 - Math.pow(1 - progress, 3));
      from.current = next;
      setShown(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{shown.toFixed(decimals)}</>;
}

function Money({ amount, currency }) {
  const parts = priceParts(Math.round(amount * 100) / 100, currency);
  return (
    <>
      {parts.prefix}
      <Tween value={parts.value} decimals={parts.decimals} />
      {parts.suffix}
    </>
  );
}

export default function Pricing({ t, lang }) {
  const sliderId = useId();
  const [detected, setCurrency] = usePlanCurrency();
  const [picked, setPicked] = useState(false);
  const currency = picked ? detected : lang === "pl" ? "PLN" : detected;
  const [ratio, setRatio] = useState(START);
  const sales = Math.round(((SALES_MAX[currency] ?? 5000) * ratio) / 50) * 50;

  const plans = PLAN_IDS.map((id) => ({
    ...CATALOG[id],
    cost: monthlyCost(CATALOG[id], currency, sales),
  }));
  const lowest = plans.reduce((best, plan) => (plan.cost.total < best.cost.total ? plan : best), plans[0]);
  const money = (amount) => formatPlanAmount(Math.round(amount * 100) / 100, currency);

  return (
    <section id="pricing" aria-labelledby="pricing-title" className="qs-band relative scroll-mt-16 py-16 sm:py-24">
      <SectionHead id="pricing-title" eyebrow={t.eyebrow} title={t.title} sub={t.sub} />

      <div className="relative mx-auto mt-10 max-w-6xl px-4 sm:mt-12 sm:px-6">
        <div className="flex flex-col items-center gap-7" data-reveal="fade">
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
          <div className="w-full max-w-xl">
            <label htmlFor={sliderId} className="flex flex-wrap items-baseline justify-center gap-x-2 text-center text-[15px] font-medium text-white/55">
              {t.sales}
              <span className="text-2xl font-semibold tracking-tight text-white tabular-nums">{money(sales)}</span>
              {t.perMonthShort}
            </label>
            <input
              id={sliderId}
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={ratio}
              onChange={(event) => setRatio(Number(event.target.value))}
              aria-valuetext={money(sales)}
              className="qs-range mt-2.5 w-full cursor-pointer"
            />
          </div>
        </div>

        <ul className="mt-8 grid gap-3 sm:mt-10 md:grid-cols-3 md:gap-4" data-reveal-stagger>
          {plans.map((plan) => {
            const best = plan.id === lowest.id;
            const features = [
              plan.maxShops == null ? t.unlimited : fill(t.shops, { n: plan.maxShops }),
              fill(t.charts, { n: plan.analyticsDays }),
              plan.proThemes && plan.customDomain ? t.premium : null,
              plan.prioritySupport ? t.priority : null,
            ].filter(Boolean);
            return (
              <li key={plan.id} className={`qs-price-card relative flex flex-col rounded-[24px] p-5 sm:p-6 ${best ? "qs-price-best" : ""}`}>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-lg font-semibold text-white">{plan.name}</h3>
                  {best && <span className="rounded-full bg-purple-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em] text-purple-200 ring-1 ring-purple-400/35">{t.lowest}</span>}
                </div>
                <p className="mt-4 flex items-baseline gap-2">
                  <span className="text-5xl font-semibold leading-none tracking-[-0.05em] text-white tabular-nums">{formatPercent(plan.feePercent)}</span>
                  <span className="text-sm font-medium text-white/45">{t.fee}</span>
                </p>
                <p className="mt-2 text-[15px] font-semibold text-white/80 tabular-nums">
                  {plan.cost.price === 0 ? (
                    t.free
                  ) : (
                    <>
                      <Money amount={plan.cost.price} currency={currency} /> <span className="font-medium text-white/40">{t.perMonth}</span>
                    </>
                  )}
                </p>

                <div className={`mt-5 rounded-xl px-3.5 py-3 transition-colors duration-300 ${best ? "bg-purple-500/15 ring-1 ring-purple-400/30" : "bg-white/[0.03] ring-1 ring-white/[0.06]"}`}>
                  <p className="text-[13px] font-medium text-white/55">
                    {t.sales} {money(sales)}, {t.youPay}
                  </p>
                  <p className="mt-0.5 text-2xl font-semibold tracking-tight text-white tabular-nums">
                    <Money amount={plan.cost.total} currency={currency} />
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-white/35 tabular-nums">
                    {fill(t.breakdown, {
                      price: money(plan.cost.price),
                      fee: money(plan.cost.fee),
                    })}
                  </p>
                </div>

                <ul className="mt-5 grid gap-2.5">
                  {features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5 text-[14px] font-medium text-white/75">
                      <FontAwesomeIcon icon={faCheck} className="mt-1 text-[11px] text-purple-300" aria-hidden="true" />
                      {feature}
                    </li>
                  ))}
                </ul>

                <span className="min-h-6 flex-1" aria-hidden="true" />
                <Link
                  href={PLAN_HREF[plan.id]}
                  className={`qs-cta inline-flex h-11 w-full items-center justify-center rounded-xl text-sm font-semibold ${plan.id === "PRO" ? "qs-cta-primary" : "qs-cta-ghost"} ${focusRing}`}
                >
                  {t.cta[plan.id]}
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="mx-auto mt-6 max-w-2xl text-center text-sm font-medium leading-relaxed text-white/40">{t.note}</p>
      </div>
    </section>
  );
}
