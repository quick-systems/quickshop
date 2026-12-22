"use client";

import { useState, useSyncExternalStore } from "react";
import { DEFAULT_PLAN_CURRENCY, PLAN_CURRENCIES, currencyForLocale } from "@/lib/plans";
import { segmentClass, segmentGroup } from "@/components/dash/ui";
import { useT } from "@/components/i18n/I18nProvider";

const subscribe = () => () => {};
const browserCurrency = () => currencyForLocale(navigator.language);
const serverCurrency = () => DEFAULT_PLAN_CURRENCY;

export function usePlanCurrency() {
  const [chosen, setChosen] = useState(null);
  const detected = useSyncExternalStore(subscribe, browserCurrency, serverCurrency);
  return [chosen ?? detected, setChosen];
}

export default function PlanCurrencySwitch({ value, onChange, disabled = false, className = "" }) {
  const t = useT();
  return (
    <div role="group" aria-label={t("Currency")} className={`${segmentGroup} ${className}`}>
      {PLAN_CURRENCIES.map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => onChange(code)}
          aria-pressed={value === code}
          disabled={disabled}
          className={segmentClass(value === code)}
        >
          {code}
        </button>
      ))}
    </div>
  );
}
