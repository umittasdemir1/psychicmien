/** Brand and shop settings in one place, so a rename touches only this file. */
export const SITE = {
  name: "WizyClub",
  /** The Etsy shop every "get a reading" button leads to. */
  etsyShopName: "PsychicMien",
  etsyShopUrl: "https://www.etsy.com/shop/PsychicMien",
} as const;

/** The header's account icon: the visitor's own orders on Etsy (orders and messages live there, not on this site). */
export const ETSY_ACCOUNT_URL = "https://www.etsy.com/your/purchases";

/** Etsy API Terms §2: shown verbatim on every page while the site uses the Etsy API. */
export const ETSY_ATTRIBUTION =
  "The term 'Etsy' is a trademark of Etsy, Inc. This application uses the Etsy API but is not endorsed or certified by Etsy, Inc.";

/**
 * The campaign / announcement bar above the header. Its text is in src/i18n/ui.ts ("announcement.text"),
 * so it can be changed per language. The whole text is the link; `path` is the page it opens (without the language
 * prefix, "" for home), or null for plain text. Set `enabled: false` to hide the bar.
 */
export const ANNOUNCEMENT: { enabled: boolean; path: string | null } = {
  enabled: true,
  path: "readings",
};
