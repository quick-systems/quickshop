"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheck, faMinus } from "@fortawesome/free-solid-svg-icons";

import { usePlanCurrency } from "@/components/PlanCurrencySwitch";
import { focusRing } from "@/components/dash/ui";
import { SectionHead } from "@/components/home/parts";
import { fill } from "@/content/home/copy";
import { priceParts } from "@/lib/plan-view";
import { PLAN_CURRENCIES, PLAN_IDS, formatPercent, formatPlanAmount, planCatalog } from "@/lib/plans";

const CATALOG = planCatalog();
const PLAN_HREF = { BASIC: "/app/new", PRO: "/app/account/change-plan", NETWORK: "/app/account/change-plan" };
// Monthly sales the slider goes up to, per plan currency.
const SALES_MAX = { PLN: 20000, EUR: 5000, USD: 5000 };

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
      const progress = Math.min(1, (now - began) / 600);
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

function Mark({ on, label }) {
  return on ? (
    <FontAwesomeIcon icon={faCheck} className="text-[13px] text-purple-300" aria-label={label} />
  ) : (
    <FontAwesomeIcon icon={faMinus} className="text-[12px] text-white/20" aria-label={label} />
  );
}

export default function Pricing({ t, lang }) {
  const sliderId = useId();
  const [detected, setCurrency] = usePlanCurrency();
  const [picked, setPicked] = useState(false);
  const currency = picked ? detected : lang === "pl" ? "PLN" : detected;
  const [ratio, setRatio] = useState(0.2);
  const max = SALES_MAX[currency] ?? 5000;
  const sales = Math.round((max * ratio) / 50) * 50;

  const plans = PLAN_IDS.map((id) => {
    const plan = CATALOG[id];
    const price = plan.prices[currency] ?? 0;
    return { ...plan, price, cost: price + (sales * plan.feePercent) / 100 };
  });
  const lowest = plans.reduce((best, plan) => (plan.cost < best.cost ? plan : best), plans[0]);

  const rows = [
    { key: "fee", value: (plan) => (plan.feePercent === 0 ? t.noFee : formatPercent(plan.feePercent)) },
    { key: "shops", value: (plan) => (plan.maxShops == null ? t.unlimited : fill(t.upTo, { n: plan.maxShops })) },
    { key: "history", value: (plan) => fill(t.days, { n: plan.analyticsDays }) },
    { key: "proThemes", on: (plan) => plan.proThemes },
    { key: "domain", on: (plan) => plan.customDomain },
    { key: "early", on: (plan) => plan.id !== "BASIC" },
    { key: "support", on: (plan) => plan.id !== "BASIC" },
    { key: "priority", on: (plan) => plan.prioritySupport },
  ];

  return (
    <section id="pricing" aria-labelledby="pricing-title" className="relative scroll-mt-16 py-28 sm:py-36">
      <SectionHead id="pricing-title" eyebrow={t.eyebrow} title={t.title} sub={t.sub} />

      <div className="relative mx-auto mt-12 max-w-6xl px-4 sm:mt-16 sm:px-6">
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
                className={`h-8 w-16 cursor-pointer rounded-full font-mono text-xs font-bold transition-colors duration-300 ${currency === code ? "bg-white text-black" : "text-white/45 hover:text-white/80"} ${focusRing}`}
              >
                {code}
              </button>
            ))}
          </div>
          <div className="w-full max-w-xl">
            <label htmlFor={sliderId} className="flex flex-wrap items-baseline justify-center gap-x-2 text-center text-[15px] font-medium text-white/55">
              {t.sales}
              <span className="text-2xl font-semibold tracking-tight text-white tabular-nums">{formatPlanAmount(sales, currency)}</span>
              {t.perMonthShort}
            </label>
            <input id={sliderId} type="range" min={0} max={1} step={0.01} value={ratio} onChange={(event) => setRatio(Number(event.target.value))} className="qs-range mt-4 w-full cursor-pointer" />
          </div>
        </div>

        <div className="mt-10 grid gap-3 md:hidden" data-reveal-stagger>
          {plans.map((plan) => {
            const best = plan.id === lowest.id;
            return (
              <article key={plan.id} className={`qs-price-table rounded-[22px] p-5 ${best ? "qs-price-best" : ""}`}>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-lg font-semibold text-white">{plan.name}</h3>
                  {plan.id === "PRO" && <span className="rounded-full bg-purple-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-purple-200 ring-1 ring-purple-400/30">{t.popular}</span>}
                </div>
                <p className="mt-3 flex items-baseline gap-2">
                  <span className="text-4xl font-semibold tracking-[-0.045em] text-white tabular-nums">
                    <Money amount={plan.price} currency={currency} />
                  </span>
                  <span className="text-[13px] font-medium text-white/40">{plan.id === "BASIC" ? t.forever : t.perMonth}</span>
                </p>
                <p className={`mt-3 flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-[13px] font-medium ${best ? "bg-purple-500/15 text-purple-100 ring-1 ring-purple-400/30" : "bg-white/[0.03] text-white/50"}`}>
                  <span>
                    {t.youPay}{" "}
                    <span className="font-semibold tabular-nums text-white">
                      <Money amount={plan.cost} currency={currency} />
                    </span>
                  </span>
                  {best && <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-purple-300">{t.lowest}</span>}
                </p>
                <dl className="mt-4 grid gap-2 text-[13px]">
                  {rows.map((row) => {
                    const on = row.on ? row.on(plan) : true;
                    return (
                      <div key={row.key} className={`flex items-center justify-between gap-3 ${on ? "" : "opacity-40"}`}>
                        <dt className="font-medium text-white/55">{t.rows[row.key]}</dt>
                        <dd className="font-semibold text-white/85 tabular-nums">{row.value ? row.value(plan) : <Mark on={on} label={on ? t.yes : t.no} />}</dd>
                      </div>
                    );
                  })}
                </dl>
                <Link
                  href={PLAN_HREF[plan.id]}
                  className={`qs-cta mt-5 inline-flex h-11 w-full items-center justify-center rounded-xl text-sm font-semibold ${plan.id === "PRO" ? "qs-cta-primary" : "qs-cta-ghost"} ${focusRing}`}
                >
                  {t.cta[plan.id]}
                </Link>
              </article>
            );
          })}
        </div>

        <div className="qs-price-table mt-12 hidden overflow-hidden rounded-[26px] md:block" data-reveal="up">
          <table className="w-full border-collapse text-left">
            <caption className="sr-only">{t.title}</caption>
            <thead>
              <tr>
                <td className="w-[26%] p-5 sm:p-6" />
                {plans.map((plan) => {
                  const best = plan.id === lowest.id;
                  return (
                    <th key={plan.id} scope="col" className={`relative p-5 align-top font-normal transition-colors duration-500 sm:p-6 ${best ? "qs-price-best" : ""}`}>
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-semibold text-white">{plan.name}</span>
                        {plan.id === "PRO" && <span className="rounded-full bg-purple-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-purple-200 ring-1 ring-purple-400/30">{t.popular}</span>}
                      </div>
                      <p className="mt-3 text-[2.6rem] font-semibold leading-none tracking-[-0.045em] text-white tabular-nums">
                        <Money amount={plan.price} currency={currency} />
                      </p>
                      <p className="mt-1.5 text-[13px] font-medium text-white/40">{plan.id === "BASIC" ? t.forever : t.perMonth}</p>
                      <p className={`mt-4 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors duration-500 ${best ? "bg-purple-500/15 text-purple-100 ring-1 ring-purple-400/30" : "bg-white/[0.03] text-white/50"}`}>
                        {t.youPay}{" "}
                        <span className="font-semibold tabular-nums text-white">
                          <Money amount={plan.cost} currency={currency} />
                        </span>
                        <span className={`mt-0.5 block text-[10px] font-bold uppercase tracking-[0.1em] ${best ? "text-purple-300" : "text-transparent"}`} aria-hidden={!best}>
                          {t.lowest}
                        </span>
                      </p>
                      <Link
                        href={PLAN_HREF[plan.id]}
                        className={`qs-cta mt-4 inline-flex h-10 w-full items-center justify-center rounded-xl text-sm font-semibold ${plan.id === "PRO" ? "qs-cta-primary" : "qs-cta-ghost"} ${focusRing}`}
                      >
                        {t.cta[plan.id]}
                      </Link>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key} className="border-t border-white/[0.06]">
                  <th scope="row" className="px-5 py-3.5 text-[14px] font-medium text-white/55 sm:px-6">
                    {t.rows[row.key]}
                  </th>
                  {plans.map((plan) => (
                    <td key={plan.id} className={`px-5 py-3.5 text-[14px] font-semibold text-white/85 tabular-nums transition-colors duration-500 sm:px-6 ${plan.id === lowest.id ? "qs-price-best" : ""}`}>
                      {row.value ? row.value(plan) : <Mark on={row.on(plan)} label={row.on(plan) ? t.yes : t.no} />}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mx-auto mt-6 max-w-2xl text-center text-sm font-medium leading-relaxed text-white/40">
          {t.note} {t.footnote}
        </p>
      </div>
    </section>
  );
}
