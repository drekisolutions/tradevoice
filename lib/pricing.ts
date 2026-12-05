/**
 * Fallback Pro prices for the Android plan cards on /upgrade, used only while
 * the RevenueCat store price (`product.priceString`) is missing, e.g. offerings
 * still loading or RevenueCat not configured. The store price always wins.
 *
 * Use these ONLY inside the Android-gated plan cards. Onboarding, terms and
 * iPhone/web show no prices at all (see tests/landingCopy.test.ts).
 *
 * Final US prices are pending Brett's decision. Set them per environment
 * without a code change:
 *   EXPO_PUBLIC_PRICE_MONTHLY_USD=12.99
 *   EXPO_PUBLIC_PRICE_ANNUAL_USD=109.99
 * Defaults keep today's text ($14.99/mo, $129/yr) until he decides.
 * Expo inlines EXPO_PUBLIC_* at build time, so a change needs a rebuild/redeploy.
 */

export const DEFAULT_MONTHLY_USD = 14.99;
export const DEFAULT_ANNUAL_USD = 129;

export function parsePriceUsd(raw: string | undefined | null, fallback: number): number {
  const n = Number.parseFloat(String(raw ?? '').trim().replace(/^\$/, ''));
  return Number.isFinite(n) && n > 0 && n < 10000 ? Math.round(n * 100) / 100 : fallback;
}

/** "$129" for whole dollars, "$14.99" otherwise; "$129.00" with alwaysCents. */
export function formatUsd(amount: number, alwaysCents = false): string {
  if (!alwaysCents && Number.isInteger(amount)) return `$${amount}`;
  return `$${amount.toFixed(2)}`;
}

export const PRICE_MONTHLY_USD = parsePriceUsd(
  process.env.EXPO_PUBLIC_PRICE_MONTHLY_USD,
  DEFAULT_MONTHLY_USD
);
export const PRICE_ANNUAL_USD = parsePriceUsd(
  process.env.EXPO_PUBLIC_PRICE_ANNUAL_USD,
  DEFAULT_ANNUAL_USD
);
