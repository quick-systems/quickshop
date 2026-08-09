/**
 * Platform cut taken from every sale, in percent.
 *
 * NEXT_PUBLIC_ so the marketing copy and the server-side fee calculation read
 * the same number. Stripe's own processing fee is charged to the seller's
 * connected account on top of this and is not included here.
 */
export const PLATFORM_FEE_PERCENT = Number(process.env.NEXT_PUBLIC_PLATFORM_FEE_PERCENT ?? 5);

/** Pro removes the per-sale fee entirely; Free pays the platform cut. */
export function feePercentForUser(accountType) {
  return accountType === "PRO" ? 0 : PLATFORM_FEE_PERCENT;
}

/** Monthly price of the Pro plan, in dollars. */
export const PRO_PRICE_MONTHLY = Number(process.env.NEXT_PUBLIC_PRO_PRICE_MONTHLY ?? 4.99);

/**
 * How far back each plan can read its own sales history, in days.
 *
 * This is what "Advanced sales analytics" on the pricing page actually means.
 *
 * The gate is history depth rather than the chart itself. A seller who cannot
 * see any numbers cannot tell whether the product is working for them, so
 * hiding the chart outright reads as a crippled product rather than as a reason
 * to upgrade.
 *
 * Basic used to stop at seven days, which was too tight to be useful: a week
 * cannot show a weekend pattern against a weekday one, and it made the standard
 * month view - the window every seller actually thinks in - a paid feature. A
 * month is the honest floor. Ninety days is what you pay for: enough to see
 * whether a sale or a price change worked, across seasons.
 */
export const ANALYTICS_DAYS = { BASIC: 30, PRO: 90 };

/** The furthest back this account may look. */
export function analyticsDaysFor(accountType) {
  return accountType === "PRO" ? ANALYTICS_DAYS.PRO : ANALYTICS_DAYS.BASIC;
}

/** Ranges offered in the UI, smallest first. Anything past the plan's cap locks. */
export const ANALYTICS_RANGES = [7, 30, 90];
