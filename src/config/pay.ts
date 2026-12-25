/**
 * The currencies a visitor pays in (user's choice, 2026-12-25): each reading and membership has a price of its own in
 * every one of them, set in the panel, and the visitor's country says which one is charged. The menu's currency only
 * changes what is shown: another currency than the one charged is an estimate at the day's rate, and said to be one.
 * Read by the build, by the sync scripts (Node) and, through the page's #pay-data, by src/scripts/site/currency.js.
 */
export const PAY = ["USD", "TRY", "EUR", "GBP", "SAR"] as const;
export type Pay = (typeof PAY)[number];
/** One price in every currency it is sold in; USD is always there. */
export type Prices = { USD: number } & Partial<Record<Pay, number>>;

/** Country (as Cloudflare names it) → what it pays in; every other country pays in USD. */
const EURO = "AD AT BE BG CY DE EE ES FI FR GR HR IE IT LT LU LV MC ME MT NL PT SI SK SM VA XK".split(" ");
export const COUNTRY_PAY: Record<string, Pay> = { TR: "TRY", SA: "SAR", GB: "GBP", ...Object.fromEntries(EURO.map((c) => [c, "EUR" as const])) };

/** The least one payment can be, about a dollar: less than that Whop offers no way to pay. */
export const MIN_CHARGE: Record<Pay, number> = { USD: 1, TRY: 50, EUR: 1, GBP: 1, SAR: 4 };

/** The currencies in which every one of `all` has a price, in PAY's order. One reading without a price in a currency
 * would leave carts there that cannot be paid, so that currency then waits and its countries pay in USD. */
export const soldIn = (all: Partial<Record<Pay, number>>[]): Pay[] => PAY.filter((c) => c === "USD" || (all.length > 0 && all.every((p) => (p[c] ?? 0) > 0)));
