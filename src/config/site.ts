/** Brand and shop settings in one place, so a rename touches only this file. */
// `with`: the sync scripts import this file in Node, which needs the attribute for JSON.
import saleData from "../data/shop/sale.json" with { type: "json" };

export const SITE = {
  name: "WizyClub",
  /** The Etsy shop every "get a reading" button leads to. */
  etsyShopName: "PsychicMien",
  etsyShopUrl: "https://www.etsy.com/shop/PsychicMien",
  /** The brand's own social profiles (Pinterest, Instagram, ...), full URLs: search engines read them as the same
   * brand (schema.org sameAs). Add each one when it exists. */
  profiles: [] as string[],
  /** The site's email addresses (Cloudflare Email Routing). The legal pages show them: hello for orders and anything
   * else, legal for privacy requests and the legal pages. */
  email: { hello: "hello@wizyclub.com", legal: "legal@wizyclub.com" },
} as const;

/**
 * The numbers on the home page's hero (with the Etsy star rating beside them): the shop's own counts over all its
 * years, set here by hand (Etsy's API knows only the Etsy shop's sales). Shown rounded to thousands: 3000 → "3K".
 */
export const STATS = { clients: 3000, readings: 18000 } as const;

/** Etsy API Terms §2: shown verbatim on every page while the site uses the Etsy API. */
export const ETSY_ATTRIBUTION =
  "The term 'Etsy' is a trademark of Etsy, Inc. This application uses the Etsy API but is not endorsed or certified by Etsy, Inc.";

/**
 * The site-wide sale, set in one place: the panel's WizyClub mode → İndirimler ve kuponlar (WizyClub's D1, `sales`).
 * The sync job (scripts/sync-shop.ts) writes the sale in force to src/data/shop/sale.json and, in the same run, prices
 * the Whop plans at it (sync-whop.ts), so the price shown is always the price charged. Every price on the site shows
 * the full price struck through and the sale price beside it; the announcement text says the same percent
 * ("{percent}"). percent 0: no sale. `until` is the moment the sale ends (ISO, Türkiye time; the panel sets it to the minute), for the cart reminder's
 * time left.
 * The panel's "Siteye gönder" runs the job at once; otherwise it runs every 6 hours and just after midnight (Türkiye).
 */
export const SALE: { percent: number; until: string | null } = { percent: saleData.percent, until: saleData.until };

/**
 * Payments on the site (docs/WHOP-PLAN.md). Whop is the till: a reading's own checkout page (/{lang}/checkout/{id}/)
 * takes the buyer's question, then shows Whop's embedded payment form for that reading's hidden Whop plan
 * (src/data/whop/plans.json, kept by scripts/sync-whop.ts). While `enabled` is false the checkout pages exist but
 * nothing links to them (testing by direct address only), and the buy buttons go to Etsy as before.
 */
export const PAYMENTS = { enabled: true } as const;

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
