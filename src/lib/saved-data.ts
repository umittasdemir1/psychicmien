// The readings as the browser needs them for favorites and the header search: one small JSON file per
// language (src/pages/data/saved-[lang].json.ts), fetched once and then kept by the browser. Its URL carries a hash of
// its content, so a new sync makes a new URL and the file itself can be cached for good (public/_headers).
import type { Locale } from "../i18n/locales";
import { readingUrl } from "../i18n/url";
import { useT, type UiKey } from "../i18n/ui";
import { listings, mainCategory, fullPrices, priceList, salePrices, saleOf, popularListings, listingText, categoriesOf } from "./shop";
import { cartPlans, fullPlans, maxQuantity } from "./whop";
import { hashedUrl } from "./hashed";
import { formOf } from "./forms";

const cache = new Map<Locale, string>();

function questionsOf(l: (typeof listings)[number], lang: Locale, t: ReturnType<typeof useT>) {
  const f = formOf(l, lang);
  const q = {
    ...(f.fields.questions === "list" ? {} : { m: f.fields.questions }),
    ...Object.fromEntries((["l", "item", "add"] as const).map((k) => [k, f.word("questions", k)]).filter(([k, v]) => v && v !== (k === "l" ? t("form.questions") : undefined))),
  };
  return Object.keys(q).length ? { q } : {};
}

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
      // the price after its sale (the shop's or its own), and the full price while it has one: lists in PAY_LIVE's order, of
      // which the browser takes the one the visitor pays in (site/saved.js: `now`, `was`, `plan`, `fp`)
      p: priceList(salePrices(l)),
      ...(saleOf(l) ? { w: priceList(fullPrices(l)) } : {}),
      d: text.detail ?? "", c: main ? t(`filter.${main}` as UiKey) : "",
      // the cart (src/scripts/site/cart.js): the Whop plans it is paid with on this site, and the most one order holds
      // f: the full-price plans, paid with a coupon taken off the full price instead of the sale
      ...(cartPlans(l) ? { v: cartPlans(l), max: maxQuantity(l), f: fullPlans(l) } : {}),
      // the questions, as the cart shows them (src/scripts/questions.js): m "list" (left out) | "opt" | "text" | "off", and the
      // words that are not the usual ones
      ...questionsOf(l, lang, t),
      s: [l.title, text.lang === "en" ? "" : `${text.name} ${text.detail ?? ""}`, ...categoriesOf(l).map((c) => t(`filter.${c}` as UiKey))].join(" "),
    }];
  }));
  const json = JSON.stringify({ items, popular: popularListings.slice(0, 10).map((l) => l.id) });
  cache.set(lang, json);
  return json;
}

/** The file's address, with the hash of its content. */
export const savedDataUrl = (lang: Locale) => hashedUrl(`/data/saved-${lang}.json`, savedDataJson(lang));
