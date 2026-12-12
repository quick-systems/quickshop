export const PLATFORM_FEE_PERCENT = Number(process.env.NEXT_PUBLIC_PLATFORM_FEE_PERCENT ?? 5);

export function feePercentForUser(accountType) {
  return accountType === "PRO" ? 0 : PLATFORM_FEE_PERCENT;
}

export const PRO_PRICE_MONTHLY = Number(process.env.NEXT_PUBLIC_PRO_PRICE_MONTHLY ?? 4.99);

export const ANALYTICS_DAYS = { BASIC: 30, PRO: 90 };

export function analyticsDaysFor(accountType) {
  return accountType === "PRO" ? ANALYTICS_DAYS.PRO : ANALYTICS_DAYS.BASIC;
}

export const ANALYTICS_RANGES = [7, 30, 90];
