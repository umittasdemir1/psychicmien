/** Brand and shop settings in one place, so a rename touches only this file. */
// `with`: the sync scripts import this file in Node, which needs the attribute for JSON.
import saleData from "../data/shop/sale.json" with { type: "json" };
import tierData from "../data/shop/tiers.json" with { type: "json" };
import { MIN_CHARGE, type Pay, type Prices } from "./pay.ts";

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
  instagram: { en: "https://www.instagram.com/wizyclub/" },
  facebook: {},
  pinterest: { en: "https://www.pinterest.com/wizyclub/" },
  x: {},
  tiktok: { en: "https://www.tiktok.com/@wizyclub" },
  youtube: { en: "https://www.youtube.com/@wizyclub" },
  snapchat: {},
  telegram: {},
};

/** Pinterest's proof that the site is ours (Settings → Claimed accounts), on every page and at the root address. */
export const PINTEREST_VERIFY = "9ad7876c1e5a817ecc537b6523021095";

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
 * `type`: a percent off, or a flat amount off each reading: `amount` in US dollars, `amounts` in the other currencies. `on` false: no sale. `until` is the moment
 * the sale ends (ISO, Türkiye time; the panel sets it to the minute), for the cart reminder's time left.
 * The panel's "Siteye gönder" runs the job at once, and so does its minute cron at a sale's start and end.
 */
type SaleEntry = { type: "percent" | "flat"; amount: number; amounts?: Partial<Record<Pay, number>>; until: string | null };
const sale = saleData as SaleEntry & { readings?: Record<string, SaleEntry> };
export const SALE: SaleEntry & { on: boolean } = { on: sale.amount > 0, type: sale.type, amount: sale.amount, amounts: sale.amounts, until: sale.until };

/** What a flat sale takes off, in `cur`; 0 where the panel has no amount for it. */
export const flatOff = (s: SaleEntry, cur: Pay): number => (cur === "USD" ? s.amount : (s.amounts?.[cur] ?? 0));
const cutBy = (price: number, s: SaleEntry, cur: Pay) => Math.round(s.type === "percent" ? price * (100 - s.amount) : (price - flatOff(s, cur)) * 100) / 100;

/** The sale a reading sells at: the shop's or its own (panel: one reading's discount), whichever leaves the lower price in
 * dollars; the same one in every currency. Null when there is none. One that would leave less than $1 is left out (Whop
 * cannot charge it; the panel refuses it). */
export function saleOn(usd: number, id: number): SaleEntry | null {
  const own = sale.readings?.[String(id)];
  return [SALE.on ? SALE : null, own ?? null]
    .filter((s): s is SaleEntry => s !== null && cutBy(usd, s, "USD") >= MIN_CHARGE.USD)
    .reduce<SaleEntry | null>((best, s) => (best && cutBy(usd, best, "USD") <= cutBy(usd, s, "USD") ? best : s), null);
}

/** A reading's prices after its sale, to the cent (the site and the Whop prices both use this). A currency the sale would
 * leave too little to charge in keeps its full price. */
export function saleCut(prices: Prices, id: number): Prices {
  const s = saleOn(prices.USD, id);
  if (!s) return prices;
  return Object.fromEntries(Object.entries(prices).map(([c, n]) => {
    const cut = cutBy(n, s, c as Pay);
    return [c, cut >= MIN_CHARGE[c as Pay] ? cut : n];
  })) as Prices;
}

/** In right-to-left text the sign of "US$" would jump to its other side ("$US"): an invisible mark holds it in place. */
export const holdSign = (price: string) => price.replace(/[A-Z]\$/g, "$&\u200e");

/** What a sale takes off, as text: "20%" ("%20" in Turkish), or "$5" for a flat amount; `sign`: "-20%". */
export function saleOffText(localeTag: string, sign = false, s: SaleEntry = SALE): string {
  if (s.type === "percent")
    return new Intl.NumberFormat(localeTag, { style: "percent", signDisplay: sign ? "always" : "never" }).format((sign ? -1 : 1) * s.amount / 100);
  const money = holdSign(new Intl.NumberFormat(localeTag, { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol", maximumFractionDigits: s.amount % 1 ? 2 : 0 }).format(s.amount));
  return sign ? `-${money}` : money;
}

/**
 * Payments on the site (docs/plan/odeme.md). Whop is the till: a reading's own checkout page (/{lang}/checkout/{id}/)
 * takes the buyer's question, then shows Whop's embedded payment form for that reading's hidden Whop plan
 * (src/data/whop/plans.json, kept by scripts/sync-whop.ts). While `enabled` is false the checkout pages exist but
 * nothing links to them (testing by direct address only), and a reading's page says it cannot be ordered now.
 */
export const PAYMENTS = { enabled: true } as const;

/**
 * Paid memberships (docs/plan/abonelik.md): the monthly prices, set in the panel (D1 `tier_prices`, written to tiers.json by
 * scripts/sync-shop.ts, Whop's plans by sync-whop.ts), and the discount on other readings, as in the
 * members API (TIERS in api/src/membership.ts). Open to all since 2026-12-25. While `enabled` is false the membership pages are not
 * built (only in `npm run dev`) and nothing links to them.
 */
export const MEMBERSHIPS = { enabled: true, plus: { prices: tierData.plus as Prices, discount: 15 }, premium: { prices: tierData.premium as Prices, discount: 20 } };
export const membershipsOn: boolean = MEMBERSHIPS.enabled || !!import.meta.env?.DEV;

/**
 * The partner (affiliate) programme (#36): the share of what a buyer paid that goes to whoever's link (?a=<Whop username>)
 * brought them within `days`; of a membership, of its first payment only. The same percent in api/src/partners.ts.
 */
export const PARTNERS = { percent: 15, days: 30 } as const;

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
 * Member accounts (docs/plan/uyelik.md): sign-in, profile, favourites kept with the account. The screens talk to the
 * members API (api/, a Worker on api.wizyclub.com). Open to all since 2026-12-20; set `enabled` to false to hide the
 * account card again (a browser that opened any page with `?accounts=1` would still see it, for private testing).
 * `turnstileKey` is Cloudflare Turnstile's public site key for the person check (empty: the check is skipped, and the
 * API skips it too while it has no secret).
 */
export const ACCOUNTS = {
  enabled: true,
  // "Continue with …" buttons, in this order: "google", "facebook", "microsoft"; one goes in once its keys are in the
  // members API (api/src/oauth.ts)
  providers: ["google", "microsoft"] as string[],
  api: import.meta.env?.DEV ? "http://localhost:8787" : "https://api.wizyclub.com",
  // in dev, Cloudflare's test key that always passes (api/.dev.vars holds its test secret)
  turnstileKey: import.meta.env?.DEV ? "1x00000000000000000000AA" : "0x4AAAAAAG4zAzE5Oc-Hmas-",
} as const;

/** Notifications (api/src/push.ts): the public half of the site's key pair; the private half is a secret of the members
 * API. A new pair would silence every device that has notifications on. */
export const PUSH_KEY = "BFQymus2K_0kayQIj034JYpV66gZKsFoWAZs5xIrGcEjwSDucFa8Gr2NFPVedx81kCXvKHuwBtyoPWbNrIHwbgY";

/** The morning horoscope notification, suspended (user's choice, 2026-12-30: poor words, costly to write). While false no words are
 * written for it (scripts/generate-horoscopes.ts) and nothing offers it; the API sends none (push_auto 'daily', migration 0039).
 * To bring it back: true here, and its switch on in the panel (WizyClub → Bildirimler). */
export const HOROSCOPE_PUSH = false;
