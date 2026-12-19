"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheck, faXmark } from "@fortawesome/free-solid-svg-icons";

import { usePlanCurrency } from "@/components/PlanCurrencySwitch";
import { focusRing } from "@/components/dash/ui";
import { planCards, priceParts } from "@/lib/plan-view";
import { PLAN_CURRENCIES, formatPercent, formatPlanAmount, planCatalog } from "@/lib/plans";

const CATALOG = planCatalog();

const PLAN_CTA = {
  BASIC: { label: "Start for free", href: "/app/new" },
  PRO: { label: "Go Pro", href: "/app/account/change-plan" },
  NETWORK: { label: "Go Network", href: "/app/account/change-plan" },
};

// Monthly sales the calculator goes up to, per plan currency.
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
      const progress = Math.min(1, (now - began) / 650);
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

function CurrencyTabs({ value, onChange }) {
  const index = Math.max(0, PLAN_CURRENCIES.indexOf(value));
  return (
    <div role="group" aria-label="Currency" className="relative inline-flex rounded-full border border-white/10 bg-white/[0.03] p-1">
      <span aria-hidden="true" className="qs-indicator rounded-full bg-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]" style={{ "--w": "4rem", "--x": `calc(${index} * 4rem + 4px)`, "--top": "4px", "--h": "calc(100% - 8px)" }} />
      {PLAN_CURRENCIES.map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => onChange(code)}
          aria-pressed={value === code}
          className={`relative h-8 w-16 cursor-pointer rounded-full font-mono text-xs font-bold transition-colors duration-300 ${value === code ? "text-white" : "text-white/45 hover:text-white/80"} ${focusRing}`}
        >
          {code}
        </button>
      ))}
    </div>
  );
}

function Calculator({ currency }) {
  const id = useId();
  const max = SALES_MAX[currency] ?? 5000;
  const [ratio, setRatio] = useState(0.2);
  const sales = Math.round((max * ratio) / 50) * 50;
  const rows = ["BASIC", "PRO", "NETWORK"].map((plan) => {
    const item = CATALOG[plan];
    const price = item.prices[currency] ?? 0;
    const fee = (sales * item.feePercent) / 100;
    return { id: plan, name: item.name, percent: item.feePercent, cost: price + fee };
  });
  const cheapest = rows.reduce((best, row) => (row.cost < best.cost ? row : best), rows[0]);
  const top = Math.max(...rows.map((row) => row.cost), 1);

  return (
    <div className="qs-panel qs-ui mt-6 p-6 sm:p-8" data-reveal="up">
      <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr] lg:items-center">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/40">What a month costs you</p>
          <label htmlFor={id} className="mt-3 block text-lg font-semibold text-white">
            If your store sells <span className="tabular-nums text-purple-200">{formatPlanAmount(sales, currency)}</span> a month
          </label>
          <input
            id={id}
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={ratio}
            onChange={(event) => setRatio(Number(event.target.value))}
            className="mt-5 w-full"
          />
          <p className="mt-3 text-sm font-medium text-white/40">The plan price plus the platform fee. Stripe&apos;s own processing fees come on top on every plan.</p>
        </div>
        <ul className="flex flex-col gap-3">
          {rows.map((row) => {
            const best = row.id === cheapest.id;
            return (
              <li key={row.id} className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-3">
                <span className={`text-sm font-semibold ${best ? "text-white" : "text-white/55"}`}>{row.name}</span>
                <span className="relative h-2.5 overflow-hidden rounded-full bg-white/[0.06]">
                  <span
                    className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${best ? "bg-gradient-to-r from-purple-600 to-purple-300" : "bg-white/20"}`}
                    style={{ width: `${Math.max(2, (row.cost / top) * 100)}%` }}
                  />
                </span>
                <span className={`min-w-[6.5rem] text-right text-sm font-semibold tabular-nums ${best ? "text-purple-200" : "text-white/70"}`}>
                  {formatPlanAmount(Math.round(row.cost * 100) / 100, currency)}
                  {best && <span className="sr-only"> (lowest)</span>}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

export default function Pricing() {
  const [currency, setCurrency] = usePlanCurrency();
  const plans = planCards(currency, CATALOG);

  return (
    <div>
      <div className="flex justify-center" data-reveal="fade">
        <CurrencyTabs value={currency} onChange={setCurrency} />
      </div>
      <div className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-3" data-reveal-stagger>
        {plans.map((plan) => {
          const primary = plan.id === "PRO";
          const price = priceParts(plan.amount, plan.currency);
          return (
            <div
              key={plan.id}
              className={`qs-panel qs-card-hover flex flex-col p-6 sm:p-8 ${primary ? "qs-ring border-transparent bg-[linear-gradient(180deg,rgba(147,51,234,0.12),rgba(147,51,234,0)_45%),var(--qs-ink-1)]" : ""}`}
              data-spotlight
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-lg font-semibold text-white">{plan.name}</h3>
                {primary ? (
                  <span className="rounded-full border border-purple-400/40 bg-purple-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-purple-200">Most popular</span>
                ) : (
                  <span className="font-mono text-[11px] font-semibold text-white/40">{formatPercent(plan.feePercent)} fee</span>
                )}
              </div>
              <div className="mt-6 flex flex-wrap items-baseline gap-x-2">
                <div className="text-5xl font-semibold tracking-[-0.04em] tabular-nums text-white">
                  {price.prefix}
                  <Tween value={price.value} decimals={price.decimals} />
                  {price.suffix}
                </div>
                <div className="text-sm font-medium text-white/40">{plan.period}</div>
              </div>
              <p className="mt-3 text-[15px] font-medium text-white/50">{plan.blurb}</p>
              <ul className="mt-8 flex flex-col gap-3 border-t border-white/[0.06] pt-6">
                {plan.features.map((feature) => (
                  <li key={feature.label} className={`flex items-center gap-3 text-[15px] font-medium ${feature.on ? "text-white/80" : "text-white/25"}`}>
                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${feature.on ? "bg-purple-500/15 text-purple-300" : "bg-white/[0.04] text-white/25"}`} aria-hidden="true">
                      <FontAwesomeIcon icon={feature.on ? faCheck : faXmark} className="text-[10px]" />
                    </span>
                    {feature.label}
                    {!feature.on && <span className="sr-only">(not included)</span>}
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-10">
                <Link
                  href={PLAN_CTA[plan.id].href}
                  className={`qs-cta inline-flex h-11 w-full items-center justify-center rounded-xl text-sm font-semibold ${primary ? "qs-cta-primary" : "qs-cta-ghost"} ${focusRing}`}
                >
                  {PLAN_CTA[plan.id].label}
                </Link>
              </div>
            </div>
          );
        })}
      </div>
      <Calculator currency={currency} />
      <p className="mt-6 text-center text-sm font-medium text-white/40">
        One plan covers quickshop and quickpay. Paid plans renew monthly and can be switched or cancelled at any time.
      </p>
    </div>
  );
}
