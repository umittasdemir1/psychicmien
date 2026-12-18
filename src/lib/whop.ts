/**
 * Whop, the site's till (docs/WHOP-PLAN.md): each reading's hidden Whop plan, from src/data/whop/plans.json
 * (scripts/sync-whop.ts, run after every Etsy sync). Read at build time only.
 */
import plansFile from "../data/whop/plans.json";
import promosFile from "../data/whop/promos.json";
import type { Locale } from "../i18n/locales";
import { saleAmount, type Listing } from "./etsy";

interface PlanEntry {
  product: string;
  plan: string;
  /** USD, what the buyer pays. */
  price: number;
  title: string;
}

const plans = (plansFile as { plans: Record<string, PlanEntry> }).plans;

/**
 * The Whop plan that sells `listing` on this site, or null. Null too when the plan's price is not the price the site
 * shows (the Etsy price with SALE.percent off): the buyer must never pay another price than the one on the page. That
 * happens only between a price change and the next Whop sync; the page then sends the buyer to Etsy.
 */
export function sitePlan(listing: Listing): string | null {
  const entry = plans[String(listing.id)];
  if (!entry || listing.price.currency !== "USD") return null;
  return Math.abs(entry.price - saleAmount(listing.price.amount)) < 0.005 ? entry.plan : null;
}

/** Languages Whop's payment form speaks; the others get it in English. */
const WHOP_LOCALES = new Set(["en", "es", "tr"]);
export const whopLocale = (lang: Locale): string => (WHOP_LOCALES.has(lang) ? lang : "en");

/** The checkout page of a reading: /{lang}/checkout/{Etsy listing id}/. */
export const checkoutPath = (id: number) => `checkout/${id}`;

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
}

const promos = (promosFile as { promos: Promo[] }).promos;

/** The promo codes a reading's checkout may accept: those for every product, or for this reading's Whop product. */
export function promosFor(listing: Listing): Promo[] {
  const product = plans[String(listing.id)]?.product;
  return promos.filter((p) => p.product === null || p.product === product);
}
