/** Brand and shop settings in one place, so a rename touches only this file. */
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
 * The site-wide sale: the one place the discount is set. Every price on the site (reading cards, search, favorites,
 * watchlist) shows the Etsy price struck through and, beside it, the price with this discount taken off; the
 * announcement text says the same percent ("{percent}" in its text). 0 turns the sale off: plain prices, no strike.
 * Keep it the same as the sale running in the Etsy shop: the site cannot read Etsy's sales.
 * `until` is the sale's last day (Türkiye time), not shown on the site; from the next build after it, the sale is
 * off by itself (percent 0). The site is rebuilt at least daily (horoscopes) and the Whop prices follow (sync-whop).
 * null: the sale runs until the percent is set to 0.
 */
const SALE_PERCENT = 20;
const SALE_UNTIL: string | null = "2026-12-31";
const saleOn = SALE_PERCENT > 0 && (SALE_UNTIL === null || Date.now() <= Date.parse(`${SALE_UNTIL}T23:59:59+03:00`));
export const SALE: { percent: number; until: string | null } = { percent: saleOn ? SALE_PERCENT : 0, until: saleOn ? SALE_UNTIL : null };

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
 * members API (api/, a Worker on api.wizyclub.com). While `enabled` is false the account card in the menu is hidden;
 * a browser that opened any page with `?accounts=1` sees it anyway (private testing; `?accounts=0` hides it again).
 * `turnstileKey` is Cloudflare Turnstile's public site key for the person check (empty: the check is skipped, and the
 * API skips it too while it has no secret).
 */
export const ACCOUNTS = {
  enabled: false,
  api: import.meta.env.DEV ? "http://localhost:8787" : "https://api.wizyclub.com",
  // in dev, Cloudflare's test key that always passes (api/.dev.vars holds its test secret)
  turnstileKey: import.meta.env.DEV ? "1x00000000000000000000AA" : "0x4AAAAAAG4zAzE5Oc-Hmas-",
} as const;
