"use client";

// What the dashboard shows when the API refuses an action for the plan (src/lib/entitlements.js sends
// code "plan_limit" or "plan_feature"), and the small lock next to a paid control. It explains what the
// next plan adds instead of only saying it is locked.
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faLock } from "@fortawesome/free-solid-svg-icons";

import { useT } from "@/components/i18n/I18nProvider";
import { Badge, primaryButton, secondaryButton } from "@/components/dash/ui";
import { htmlLang } from "@/lib/locales";
import { currencyForLocale, formatPercent, formatPlanPrice, planCatalog } from "@/lib/plans";
import { msg } from "@/lib/msg";

export const PLANS_HREF = "/app/account/change-plan";

export const isPlanDenial = (data) => data?.code === "plan_limit" || data?.code === "plan_feature";

const LIMIT_TEXT = {
  shops: msg("Your plan includes up to {max} stores."),
  serversPerShop: msg("Your plan includes up to {max} servers per store."),
  activeProductsPerShop: msg("Your plan includes up to {max} visible products per store."),
  teamMembers: msg("Your plan includes up to {max} team members per store."),
};

const FAIR_USE_TEXT = msg("You have reached the fair-use limit of {max}. Contact support if you need more.");

const FEATURE_TEXT = {
  premiumThemes: msg("Premium themes"),
  customDomain: msg("A custom domain"),
  advancedAppearance: msg("Store widgets and advanced appearance"),
  customCss: msg("Custom CSS"),
  advancedProducts: msg("Variants, bundles and stock"),
  scheduledPromotions: msg("Scheduled sales and publishing"),
  advancedCoupons: msg("Advanced discount code rules"),
  advancedAnalytics: msg("Advanced reports"),
  exports: msg("CSV exports"),
  branding: msg("Branding controls"),
  apiAccess: msg("API access"),
  advancedRoles: msg("Team roles"),
  networkManagement: msg("Network management"),
  prioritySupport: msg("Priority support"),
};

const VALUE = {
  PRO: [
    msg("Up to 5 stores with 250 visible products each"),
    msg("Variants, bundles, stock and scheduled sales"),
    msg("Advanced discount codes, reports and CSV exports"),
    msg("Premium themes, store widgets and your own domain"),
    msg("3 team members per store"),
  ],
  NETWORK: [
    msg("Unlimited stores, servers and products, under fair use"),
    msg("15 team members per store, with roles"),
    msg("API access, custom CSS and network overview"),
    msg("Priority support"),
    msg("Everything in Pro"),
  ],
};

/** The name of a feature for an upgrade message, translated by the caller. */
export const featureLabel = (feature) => FEATURE_TEXT[feature] ?? msg("This feature");

/** A notice for a plan denial from the API. Pass the response body as denial. */
export function UpgradePrompt({ denial, onDismiss, className = "" }) {
  const t = useT();
  if (!isPlanDenial(denial)) return null;
  const catalog = planCatalog();
  const target = denial.upgrade && catalog[denial.upgrade] ? catalog[denial.upgrade] : null;
  let text;
  if (denial.code === "plan_feature") {
    text = target
      ? t("{feature} comes with {plan}.", { feature: t(featureLabel(denial.feature)), plan: target.name })
      : t("{feature} is not part of your plan.", { feature: t(featureLabel(denial.feature)) });
  } else if (!target) {
    text = t(FAIR_USE_TEXT, { max: denial.max });
  } else {
    text = `${t(LIMIT_TEXT[denial.limit] ?? msg("You have reached your plan's limit."), { max: denial.max })} ${t("Everything you already have keeps working.")}`;
  }
  return (
    <div role="status" className={`rounded-2xl border border-purple-500/25 bg-purple-500/[0.06] p-4 sm:p-5 ${className}`}>
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-purple-500/15 text-purple-300">
          <FontAwesomeIcon icon={faLock} className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white">{text}</p>
          {target && (
            <>
              <p className="mt-1 text-xs text-white/50">
                {t("{plan} costs {price} a month and takes a {fee} platform fee per sale.", {
                  plan: target.name,
                  price: formatPlanPrice(target.id, currencyForLocale(htmlLang(t.lang))),
                  fee: formatPercent(target.feePercent),
                })}
              </p>
              <ul className="mt-3 grid gap-1.5 text-xs text-white/70 sm:grid-cols-2">
                {(VALUE[target.id] ?? []).map((line) => (
                  <li key={line} className="flex items-start gap-2">
                    <span aria-hidden="true" className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-purple-400" />
                    {t(line)}
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {target && (
              <Link href={PLANS_HREF} className={primaryButton}>
                {t("See {plan}", { plan: target.name })}
                <FontAwesomeIcon icon={faArrowRight} className="h-3 w-3" />
              </Link>
            )}
            {onDismiss && (
              <button type="button" onClick={onDismiss} className={secondaryButton}>
                {t("Not now")}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** A small badge on a paid control: "Pro" or "Network", linking to the plans page. */
export function PlanLock({ plan = "PRO", className = "" }) {
  const t = useT();
  const name = planCatalog()[plan]?.name ?? "Pro";
  return (
    <Link href={PLANS_HREF} title={t("Comes with {plan}", { plan: name })} className={`inline-flex ${className}`}>
      <Badge tone="locked">
        <FontAwesomeIcon icon={faLock} className="h-2.5 w-2.5" aria-hidden="true" />
        {name}
      </Badge>
    </Link>
  );
}
