import { analyticsDaysFor as planAnalyticsDays, feePercentForUser as planFeePercent, planCatalog } from "@/lib/plans";

const CATALOG = planCatalog();

// The Free plan's cut; paid plans and per-seller overrides go through feePercentForUser.
export const PLATFORM_FEE_PERCENT = CATALOG.BASIC.feePercent;

// Takes the user row (or just its accountType); a per-seller override wins, same as quickpay.
export const feePercentForUser = (user) => planFeePercent(user);

export const ANALYTICS_DAYS = {
  BASIC: CATALOG.BASIC.analyticsDays,
  PRO: CATALOG.PRO.analyticsDays,
  NETWORK: CATALOG.NETWORK.analyticsDays,
};

export const analyticsDaysFor = (accountType) => planAnalyticsDays(accountType);

export const ANALYTICS_RANGES = [7, 30, 90, 365];
