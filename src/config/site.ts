/** Brand and shop settings in one place, so a rename touches only this file. */
// `with`: the sync scripts import this file in Node, which needs the attribute for JSON.
import saleData from "../data/shop/sale.json" with { type: "json" };

export const SITE = {
  name: "WizyClub",
  /** The site's email addresses (Cloudflare Email Routing). The legal pages show them: hello for orders and anything
   * else, legal for privacy requests and the legal pages. */
  email: { hello: "hello@wizyclub.com", legal: "legal@wizyclub.com" },
} as const;

/**
 * The brand's own social accounts, full URLs, by site language ("WizyClub Türkiye" under tr, ...): the footer's icons,
 * in this order. `en` is the main account, shown in every language without one of its own; a network with neither
 * shows its icon without a link. Search engines get them all (schema.org sameAs).
 */
type Accounts = { en?: string; es?: string; tr?: string; ar?: string; ru?: string };
export const SOCIAL: Record<"instagram" | "facebook" | "pinterest" | "x" | "tiktok" | "youtube" | "snapchat" | "telegram", Accounts> = {
  instagram: {},
  facebook: {},
  pinterest: {},
  x: {},
  tiktok: {},
  youtube: {},
  snapchat: {},
  telegram: {},
};

/**
 * The numbers on the home page's hero (with the shop's star rating beside them, src/lib/shop.ts): Mien's own counts
 * over all her years, set here by hand. Shown rounded to thousands: 3000 → "3K".
 */
export const STATS = { clients: 3000, readings: 18000 } as const;


/**
 * The site-wide sale, set in one place: the panel's WizyClub mode → İndirimler ve kuponlar (WizyClub's D1, `sales`).
 * The sync job (scripts/sync-shop.ts) writes the sale in force to src/data/shop/sale.json and, in the same run, prices
 * the Whop plans at it (sync-whop.ts), so the price shown is always the price charged. Every price on the site shows
 * the full price struck through and the sale price beside it; the announcement says what comes off ("{off}").
 * `type`: a percent off, or a flat amount of US dollars off each reading. `on` false: no sale. `until` is the moment
 * the sale ends (ISO, Türkiye time; the panel sets it to the minute), for the cart reminder's time left.
 * The panel's "Siteye gönder" runs the job at once, and so does its minute cron at a sale's start and end.
 */
type SaleEntry = { type: "percent" | "flat"; amount: number; until: string | null };
const sale = saleData as SaleEntry & { readings?: Record<string, SaleEntry> };
export const SALE: SaleEntry & { on: boolean } = { on: sale.amount > 0, type: sale.type, amount: sale.amount, until: sale.until };

const cutBy = (usd: number, s: SaleEntry) => Math.round(s.type === "percent" ? usd * (100 - s.amount) : (usd - s.amount) * 100) / 100;

/** The sale a reading sells at: the shop's or its own (panel: one reading's discount), whichever leaves the lower price;
 * null when there is none. One that would leave less than $1 is left out (Whop cannot charge it; the panel refuses it). */
export function saleOn(usd: number, id: number): SaleEntry | null {
  const own = sale.readings?.[String(id)];
  return [SALE.on ? SALE : null, own ?? null]
    .filter((s): s is SaleEntry => s !== null && cutBy(usd, s) >= 1)
    .reduce<SaleEntry | null>((best, s) => (best && cutBy(usd, best) <= cutBy(usd, s) ? best : s), null);
}

/** A reading's price in US dollars after its sale, to the cent (the site and the Whop prices both use this). */
export function saleCut(usd: number, id: number): number {
  const s = saleOn(usd, id);
  return s ? cutBy(usd, s) : usd;
}

/** What a sale takes off, as text: "20%" ("%20" in Turkish), or "$5" for a flat amount; `sign`: "-20%". */
export function saleOffText(localeTag: string, sign = false, s: SaleEntry = SALE): string {
  if (s.type === "percent")
    return new Intl.NumberFormat(localeTag, { style: "percent", signDisplay: sign ? "always" : "never" }).format((sign ? -1 : 1) * s.amount / 100);
  const money = new Intl.NumberFormat(localeTag, { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol", maximumFractionDigits: s.amount % 1 ? 2 : 0 }).format(s.amount);
  return sign ? `-${money}` : money;
}

/**
 * Payments on the site (docs/WHOP-PLAN.md). Whop is the till: a reading's own checkout page (/{lang}/checkout/{id}/)
 * takes the buyer's question, then shows Whop's embedded payment form for that reading's hidden Whop plan
 * (src/data/whop/plans.json, kept by scripts/sync-whop.ts). While `enabled` is false the checkout pages exist but
 * nothing links to them (testing by direct address only), and a reading's page says it cannot be ordered now.
 */
export const PAYMENTS = { enabled: true } as const;

/**
 * Paid memberships (docs/ABONELIK-PLAN.md): monthly prices in US dollars and the discount on other readings, as in the
 * members API (TIERS in api/src/membership.ts) and Whop's two plans. Open to all since 2026-12-25. While `enabled` is false the membership pages are not
 * built (only in `npm run dev`) and nothing links to them.
 */
export const MEMBERSHIPS = { enabled: true, plus: { price: 14.99, discount: 15 }, premium: { price: 27.99, discount: 20 } } as const;
export const membershipsOn: boolean = MEMBERSHIPS.enabled || !!import.meta.env?.DEV;

/**
 * The campaign / announcement bar above the header. Its text is in src/i18n/ui.ts ("announcement.text"),
 * so it can be changed per language. The whole text is the link; `path` is the page it opens (without the language
 * prefix, "" for home), or null for plain text. Set `enabled: false` to hide the bar.
 */
export const ANNOUNCEMENT: { enabled: boolean; path: string | null } = {
  enabled: true,
  path: "readings",
};

/**
 * Member accounts (docs/UYELIK-PLAN.md): sign-in, profile, favourites kept with the account. The screens talk to the
 * members API (api/, a Worker on api.wizyclub.com). Open to all since 2026-12-20; set `enabled` to false to hide the
 * account card again (a browser that opened any page with `?accounts=1` would still see it, for private testing).
 * `turnstileKey` is Cloudflare Turnstile's public site key for the person check (empty: the check is skipped, and the
 * API skips it too while it has no secret).
 */
export const ACCOUNTS = {
  enabled: true,
  api: import.meta.env?.DEV ? "http://localhost:8787" : "https://api.wizyclub.com",
  // in dev, Cloudflare's test key that always passes (api/.dev.vars holds its test secret)
  turnstileKey: import.meta.env?.DEV ? "1x00000000000000000000AA" : "0x4AAAAAAG4zAzE5Oc-Hmas-",
} as const;

/** Notifications (api/src/push.ts): the public half of the site's key pair; the private half is a secret of the members
 * API. A new pair would silence every device that has notifications on. */
export const PUSH_KEY = "BFQymus2K_0kayQIj034JYpV66gZKsFoWAZs5xIrGcEjwSDucFa8Gr2NFPVedx81kCXvKHuwBtyoPWbNrIHwbgY";
