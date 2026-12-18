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
 * Keep it the same as the sale running in the Etsy shop: the site cannot read Etsy's sales, and the price a buyer
 * pays is Etsy's.
 */
export const SALE = { percent: 20 } as const;

/**
 * The campaign / announcement bar above the header. Its text is in src/i18n/ui.ts ("announcement.text"),
 * so it can be changed per language. The whole text is the link; `path` is the page it opens (without the language
 * prefix, "" for home), or null for plain text. Set `enabled: false` to hide the bar.
 */
export const ANNOUNCEMENT: { enabled: boolean; path: string | null } = {
  enabled: true,
  path: "readings",
};
