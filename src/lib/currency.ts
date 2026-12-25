/**
 * Currencies a visitor can see prices in (menu → currency). What they pay in follows their country
 * (src/config/pay.ts); any other currency is an estimate, worked out in the browser with the day's rates from
 * src/data/fx/rates.json (scripts/sync-fx.ts, GitHub Actions), and said to be one.
 * [code, region for the country name and flag]. "EU" is the euro area.
 */
export const CURRENCIES = [
  ["USD", "US"],
  ["EUR", "EU"],
  ["GBP", "GB"],
  ["TRY", "TR"],
  ["CAD", "CA"],
  ["AUD", "AU"],
  ["MXN", "MX"],
  ["SAR", "SA"],
  ["AED", "AE"],
  ["RUB", "RU"],
] as const;

export type Currency = (typeof CURRENCIES)[number][0];
export const BASE_CURRENCY: Currency = "USD";
export const CURRENCY_CODES = CURRENCIES.map(([c]) => c);

/** The round flag of a region (circle-flags, MIT, in public/images/flags/). */
export const flagSrc = (region: string) => `/images/flags/${region.toLowerCase()}.svg`;
