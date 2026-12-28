/**
 * Whop, the site's till (docs/plan/odeme.md): each reading's hidden Whop plan, from src/data/whop/plans.json
 * (scripts/sync-whop.ts, run in the shop's sync job after the readings are written). Read at build time only.
 */
import { MAX_QUANTITY } from "../scripts/questions.js";
import plansFile from "../data/whop/plans.json";
import promosFile from "../data/whop/promos.json";
import type { Locale } from "../i18n/locales";
import { PAYMENTS } from "../config/site";
import type { Pay } from "../config/pay";
import { PAY_LIVE, fullPrices, salePrices, type Listing } from "./shop";

interface PlanEntry {
  product: string;
  plan: string;
  /** USD, what the buyer pays. */
  price: number;
  title: string;
  /** The plan allows a quantity above 1 (allow_multiple_quantity). */
  multi?: boolean;
  /** The price includes tax (override_tax_type "inclusive"). */
  taxIncluded?: boolean;
  /** The same reading at its full price, for coupons taken off the full price. */
  fullPlan?: string;
  fullPrice?: number;
  /** The same two in the other currencies. */
  other?: Partial<Record<Pay, OtherPlans>>;
}
interface OtherPlans { plan: string; price: number; fullPlan: string; fullPrice: number }

const plans = (plansFile as { plans: Record<string, PlanEntry> }).plans;

const inCurrency = (e: PlanEntry | undefined, c: Pay): Partial<OtherPlans> | undefined => (c === "USD" ? e : e?.other?.[c]);
const same = (a: number | undefined, b: number | undefined) => a !== undefined && b !== undefined && Math.abs(a - b) < 0.005;

/**
 * The Whop plans that sell `listing` on this site, one per currency in PAY_LIVE's order, or null. Null too when a plan's
 * price is not the price the site shows (the reading's price with the sale off): the buyer must never pay another price
 * than the one on the page. That happens only between a price change and the next Whop sync; the page then says to try
 * again soon.
 */
export function sitePlans(listing: Listing): string[] | null {
  const entry = plans[String(listing.id)], now = salePrices(listing);
  const ids = PAY_LIVE.map((c) => { const e = inCurrency(entry, c); return e?.plan && same(e.price, now[c]) ? e.plan : null; });
  return ids.every((id) => id !== null) ? ids : null;
}

/** The full-price Whop plans of `listing` (paid with a coupon taken off the full price), in PAY_LIVE's order; null where the
 * plan's price is not the reading's full price (between a price change and the next Whop sync). */
export function fullPlans(listing: Listing): (string | null)[] {
  const entry = plans[String(listing.id)], full = fullPrices(listing);
  return PAY_LIVE.map((c) => { const e = inCurrency(entry, c); return e?.fullPlan && same(e.fullPrice, full[c]) ? e.fullPlan : null; });
}

/** Payments on the site, and so the cart, are on (PAYMENTS.enabled; always in `npm run dev`). */
export const cartOn: boolean = PAYMENTS.enabled || import.meta.env.DEV;

/** The plans to sell `listing` with on this site now: its sitePlans while the cart is on. */
export const cartPlans = (listing: Listing): string[] | null => (cartOn ? sitePlans(listing) : null);

/** How many of `listing` one order may hold: MAX_QUANTITY once its Whop plan allows more than one, else 1. */
export const maxQuantity = (listing: Listing): number => (plans[String(listing.id)]?.multi ? MAX_QUANTITY : 1);

/** Languages Whop's payment form speaks; the others get it in English. */
const WHOP_LOCALES = new Set(["en", "es", "tr"]);
export const whopLocale = (lang: Locale): string => (WHOP_LOCALES.has(lang) ? lang : "en");

/** An active Whop promo code, as scripts/sync-whop.ts writes it: the SHA-256 hash of the code (lowercase), never the code. */
export interface Promo {
  hash: string;
  type: "percent" | "flat";
  /** Percent (25 = 25 %) or an amount in `currency`. */
  amount: number;
  currency: string;
  /** The Whop product it is limited to, or null for all. */
  product: string | null;
  expires: string | null;
  newOnly: boolean;
  /** Taken off the full price instead of on top of the sale (the full-price plans are paid). */
  full?: boolean;
}

const promos = (promosFile as { promos: Promo[] }).promos;

/** Every active promo code, for the checkout page: a code limited to one product counts only for that reading's lines. */
export const allPromos = (): Promo[] => promos;

/** Reading code → its Whop product, to match the promo codes limited to one product. */
export const productIds = (): Record<string, string> =>
  Object.fromEntries(Object.entries(plans).map(([id, e]) => [id, e.product]));
