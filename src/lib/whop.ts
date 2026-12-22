/**
 * Whop, the site's till (docs/WHOP-PLAN.md): each reading's hidden Whop plan, from src/data/whop/plans.json
 * (scripts/sync-whop.ts, run in the shop's sync job after the readings are written). Read at build time only.
 */
import plansFile from "../data/whop/plans.json";
import promosFile from "../data/whop/promos.json";
import type { Locale } from "../i18n/locales";
import { PAYMENTS } from "../config/site";
import { saleAmount, type Listing } from "./shop";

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
}

const plans = (plansFile as { plans: Record<string, PlanEntry> }).plans;

/**
 * The Whop plan that sells `listing` on this site, or null. Null too when the plan's price is not the price the site
 * shows (the reading's price with the site-wide sale off): the buyer must never pay another price than the one on the
 * page. That happens only between a price change and the next Whop sync; the page then says to try again soon.
 */
export function sitePlan(listing: Listing): string | null {
  const entry = plans[String(listing.id)];
  if (!entry || listing.price.currency !== "USD") return null;
  return Math.abs(entry.price - saleAmount(listing.price.amount)) < 0.005 ? entry.plan : null;
}

/** The full-price Whop plan of `listing` (paid with a coupon taken off the full price), or null when its price is not
 * the reading's full price (between a price change and the next Whop sync). */
export function fullPlan(listing: Listing): string | null {
  const entry = plans[String(listing.id)];
  if (!entry?.fullPlan || entry.fullPrice === undefined || listing.price.currency !== "USD") return null;
  return Math.abs(entry.fullPrice - listing.price.amount) < 0.005 ? entry.fullPlan : null;
}

/** Payments on the site, and so the cart, are on (PAYMENTS.enabled; always in `npm run dev`). */
export const cartOn: boolean = PAYMENTS.enabled || import.meta.env.DEV;

/** The plan to sell `listing` with on this site now: its sitePlan while the cart is on. */
export const cartPlan = (listing: Listing): string | null => (cartOn ? sitePlan(listing) : null);

/** Most of one reading in one order (the quantity on the reading's page). */
export const MAX_QUANTITY = 10;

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
