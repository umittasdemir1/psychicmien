// The readings as the browser needs them for favorites and the header search: one small JSON file per
// language (src/pages/data/saved-[lang].json.ts), fetched once and then kept by the browser. Its URL carries a hash of
// its content, so a new sync makes a new URL and the file itself can be cached for good (public/_headers).
import type { Locale } from "../i18n/locales";
import { readingUrl } from "../i18n/url";
import { useT, type UiKey } from "../i18n/ui";
import { SALE } from "../config/site";
import { listings, mainCategory, saleAmount, popularListings, listingText, categoriesOf } from "./shop";
import { cartPlan, fullPlan, maxQuantity } from "./whop";
import { hashedUrl } from "./hashed";

const cache = new Map<Locale, string>();

/** The file's text: each reading's name, picture, link, price, detail line and type (in the language), its Whop plan
 * when it can be bought on the site, the words search matches, and the ids of the ten most popular, in order. */
export function savedDataJson(lang: Locale): string {
  const hit = cache.get(lang);
  if (hit) return hit;
  const t = useT(lang);
  const items = Object.fromEntries(listings.map((l) => {
    const main = mainCategory(l);
    const text = listingText(l, lang);
    return [l.id, {
      t: text.name, img: l.images[0]?.small ?? "", url: readingUrl(lang, l),
      // the price after the sale (SALE), and the full price while a sale is on
      usd: l.price.currency === "USD" ? saleAmount(l.price.amount) : null,
      was: SALE.on && l.price.currency === "USD" ? l.price.amount : null,
      d: text.detail ?? "", c: main ? t(`filter.${main}` as UiKey) : "",
      // the cart (src/scripts/site/cart.js): the Whop plan it is paid with on this site, and the most one order holds
      // fp: the full-price plan, paid with a coupon taken off the full price instead of the sale
      ...(cartPlan(l) ? { plan: cartPlan(l), max: maxQuantity(l), ...(fullPlan(l) ? { fp: fullPlan(l) } : {}) } : {}),
      s: [l.title, text.lang === "en" ? "" : `${text.name} ${text.detail ?? ""}`, ...categoriesOf(l).map((c) => t(`filter.${c}` as UiKey))].join(" "),
    }];
  }));
  const json = JSON.stringify({ items, popular: popularListings.slice(0, 10).map((l) => l.id) });
  cache.set(lang, json);
  return json;
}

/** The file's address, with the hash of its content. */
export const savedDataUrl = (lang: Locale) => hashedUrl(`/data/saved-${lang}.json`, savedDataJson(lang));
