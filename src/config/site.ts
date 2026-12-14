/** Brand and shop settings in one place, so a rename touches only this file. */
export const SITE = {
  name: "WizyClub",
  /** The Etsy shop every "get a reading" button leads to. */
  etsyShopName: "PsychicMien",
  etsyShopUrl: "https://www.etsy.com/shop/PsychicMien",
} as const;

/** Etsy API Terms §2: shown verbatim on every page while the site uses the Etsy API. */
export const ETSY_ATTRIBUTION =
  "The term 'Etsy' is a trademark of Etsy, Inc. This application uses the Etsy API but is not endorsed or certified by Etsy, Inc.";
