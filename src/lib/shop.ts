/**
 * The shop's data as the site reads it, at build time only; pages never call D1 themselves. The readings and the
 * reviews are WizyClub's own (D1, edited in the panel: WizyClub mode → Ürünler), written to src/data/shop/ by
 * scripts/sync-products.ts with their translations. Nothing here comes from a marketplace (user's choice, 2026-12-22).
 */
import productsFile from "../data/shop/products.json";
import reviewsFile from "../data/shop/reviews.json";
import type { Locale } from "../i18n/locales";
import { MEMBERSHIPS, flatOff, holdSign, saleCut, saleOn } from "../config/site";
import { soldIn, type Pay, type Prices } from "../config/pay";
import type { ListingForm } from "./forms";

export interface ListingImage {
  /** ~570 px wide, for cards. */
  small: string;
  full: string;
}

export interface Listing {
  /** The reading's code in WizyClub's catalogue (110008): its SKU without the prefix (api/migrations/0012). */
  id: number;
  /** WZ110008: the code with WizyClub's prefix. */
  sku: string;
  /** The page address's words from the English name; the page is /{lang}/readings/{slug}-{id}/ (readingUrl). */
  slug: string;
  /** Slugs it had before a rename; the build sends them on to the page (astro.config _redirects). */
  pastSlugs?: string[];
  /** Ids it had before its code: old links and saved carts find it (astro.config _redirects, old-ids.js). */
  oldIds: number[];
  /** English name ("Love Tarot Reading") and the line under it, or null. */
  name: string;
  detail: string | null;
  /** name - detail, as the reading-type rules read it. */
  title: string;
  description: string;
  price: { amount: number; currency: string };
  /** Its prices in the other currencies, set in the panel. */
  prices?: Partial<Record<Pay, number>>;
  tags: string[];
  images: ListingImage[];
  favorites: number | null;
  /** Reading types set in the panel; empty = found from the name (categoriesOf). */
  categories: string[];
  /** What it asks the client (src/lib/forms.ts); missing = the general form. */
  form?: ListingForm;
  /** The other languages' words (scripts/translate-products.ts or the panel); a missing one shows the English. */
  texts: Partial<Record<Locale, Omit<ListingText, "lang">>>;
}

/**
 * A reading's picture in one of the sizes pages use. Every picture is on img.wizyclub.com (uploaded in the panel): a
 * folder with 1140, 794 and 570 wide and a 300 square; any other address is used as it is.
 */
export const imageSized = (fullUrl: string, size: "570xN" | "794xN" | "1140xN" | "300x300") =>
  fullUrl.replace(/\/1140\.(webp|jpg)$/, `/${parseInt(size, 10)}.$1`);

export interface Review {
  rating: number;
  text: string;
  /** ISO date (yyyy-mm-dd). */
  date: string;
  /** The reading reviewed (its code); null when it is not one of the site's readings. */
  productId: number | null;
  /** The buyer's first name and last initial ("Sarah M."); null when unknown. */
  name: string | null;
}

/** The active readings, in the panel's order (most popular first). */
export const listings = (productsFile as { listings: Listing[] }).listings;
/** Every review, newest first (src/data/shop/reviews.json: D1 reviews, written by scripts/sync-products.ts). */
export const reviews = (reviewsFile as { reviews: Review[] }).reviews;
/** The shop's rating: the average of every review, and how many there are. */
export const shopRating = {
  count: reviews.length,
  average: reviews.length ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : null,
};

/** The shop's per-sign tarot reading, matched by the sign's English name in the title (e.g. "Scorpio Tarot Reading"). */
export function readingForSign(englishName: string): Listing | undefined {
  const needle = `${englishName} tarot reading`.toLowerCase();
  return listings.find((l) => l.title.toLowerCase().includes(needle));
}

export function formatPrice(p: Listing["price"], localeTag: string): string {
  return holdSign(new Intl.NumberFormat(localeTag, { style: "currency", currency: p.currency, currencyDisplay: "narrowSymbol" }).format(p.amount));
}

const everyPrice = (l: Listing): Prices => ({ ...l.prices, USD: l.price.amount });
/** The currencies the shop sells in now (src/config/pay.ts): those in which every reading and both memberships have a price. */
export const PAY_LIVE: Pay[] = soldIn([...listings.map(everyPrice), MEMBERSHIPS.plus.prices, MEMBERSHIPS.premium.prices]);

/** A reading's full prices, in the currencies the shop sells in. */
export const fullPrices = (l: Listing): Prices => Object.fromEntries(PAY_LIVE.map((c) => [c, everyPrice(l)[c]!])) as Prices;
/** The same with its sale (the shop's or its own) taken off, to the cent. */
export const salePrices = (l: Listing): Prices => saleCut(fullPrices(l), l.id);
/** Prices as the browser reads them ([data-price], src/scripts/site/currency.js): a list in PAY_LIVE's order. */
export const priceList = (p: Partial<Record<Pay, number>>): number[] => PAY_LIVE.map((c) => p[c] ?? 0);
export const priceAttr = (p: Partial<Record<Pay, number>>): string => JSON.stringify(priceList(p));

/** What a flat sale takes off, in each currency. */
export const flatPrices = (s: Parameters<typeof flatOff>[0]) => Object.fromEntries(PAY_LIVE.map((c) => [c, flatOff(s, c)])) as Prices;

/** A reading's price after its sale, in US dollars: what the page holds until the browser knows the visitor's country. */
export const salePrice = (l: Listing): Listing["price"] => ({ ...l.price, amount: salePrices(l).USD });
/** The sale it sells at, or null: then only one price is shown. */
export const saleOf = (l: Listing) => saleOn(l.price.amount, l.id);

/** The reading's English name ("Love Tarot Reading"). */
export const shortTitle = (listing: Listing): string => listing.name;

/** The English line under the name, if any (e.g. "Soulmate, Twin Flame and Relationship Guidance"). */
export const titleDetail = (listing: Listing): string | null => listing.detail;

/** A reading's texts as a page in `lang` shows them, and the language they are really in. */
export interface ListingText {
  name: string;
  detail: string | null;
  description: string;
  /** "en" when no translation exists yet for `lang` (the page then shows the English text). */
  lang: Locale;
}

/** The reading's name, detail line and description in `lang` (scripts/translate-products.ts), else in English. */
export function listingText(listing: Listing, lang: Locale): ListingText {
  const tr = lang === "en" ? undefined : listing.texts[lang];
  return tr ? { ...tr, lang } : { name: shortTitle(listing), detail: titleDetail(listing), description: listing.description, lang: "en" };
}

export const CATEGORIES = ["love", "soulmate", "career", "tarot", "blind", "psychic", "yesno", "timing", "dream", "akashic", "coffee"] as const;
export type Category = (typeof CATEGORIES)[number];

/**
 * How a listing falls into a type. Most types go by the reading's own name (shortTitle: "Love Tarot Reading"), not by
 * the long list of keywords after it in its title ("... Love, Career and Future Predictions"), so a coffee reading is not
 * also a love and a career reading. The `full` ones look at the whole title: their words only come up there when the
 * reading really covers them (soulmate and twin flame, "When will I get married?", timing predictions).
 */
const CATEGORY_RULES: Record<Category, { re: RegExp; full?: true; wide?: RegExp }> = {
  love: { re: /love|relationship|soulmate|marr/i },
  soulmate: { re: /soulmate|twin flame/i, full: true },
  // Career also takes the general readings whose title offers it ("Tarot Reading for Love and Career"), but never the
  // coffee reading, which only lists it among its keywords.
  career: { re: /career|job|business|money/i, wide: /career/i },
  tarot: { re: /tarot/i },
  blind: { re: /blind/i, full: true },
  psychic: { re: /psychic|clairvoyant|medium|intuitive/i },
  yesno: { re: /yes or no|pendulum/i },
  timing: { re: /time frame|timing|when will/i, full: true },
  dream: { re: /dream/i, full: true },
  akashic: { re: /akashic|past li/i, full: true },
  coffee: { re: /coffee/i, full: true },
};

const matches = (c: Category, listing: Listing) => {
  const rule = CATEGORY_RULES[c];
  if (rule.re.test(rule.full ? listing.title : shortTitle(listing))) return true;
  return !!rule.wide && rule.wide.test(listing.title) && !CATEGORY_RULES.coffee.re.test(listing.title);
};

/** The reading's types: those set in the panel, else the ones its name and title show. */
export const categoriesOf = (listing: Listing): Category[] =>
  listing.categories.length ? CATEGORIES.filter((c) => listing.categories.includes(c)) : CATEGORIES.filter((c) => matches(c, listing));

/**
 * The one reading type that best names a listing ("Love reading", "Tarot reading"): matched against its short title
 * first, most specific type first, then against the full title.
 */
const MAIN_ORDER: Category[] = ["coffee", "dream", "akashic", "yesno", "timing", "love", "career", "blind", "tarot", "psychic", "soulmate"];
export const mainCategory = (listing: Listing): Category | undefined => {
  const short = shortTitle(listing);
  const own = categoriesOf(listing);
  return MAIN_ORDER.find((c) => own.includes(c) && CATEGORY_RULES[c].re.test(short)) ?? MAIN_ORDER.find((c) => own.includes(c));
};

/** The reading types that have at least one listing, in CATEGORIES order (menu and filter chips). */
export const readingCategories: Category[] = CATEGORIES.filter((c) => listings.some((l) => categoriesOf(l).includes(c)));

/**
 * A reading's <title>: its name, with the line under it when both fit a search result; when others share the name, as
 * much of that line as fits and still tells them apart.
 */
export function listingSeoTitle(listing: Listing, lang: Locale): string {
  const key = (s: string) => s.toLocaleLowerCase(lang);
  const { name, detail } = listingText(listing, lang);
  const same = listings.filter((l) => l.id !== listing.id).map((l) => listingText(l, lang)).filter((x) => key(x.name) === key(name));
  if (!detail) return name;
  if (!same.length) {
    const both = `${name}${/[?؟]$/.test(name) ? "" : ":"} ${detail}`;
    return [...both].length <= 60 ? both : name;
  }
  const parts = detail.split(/(?=[,،·])/);
  for (let n = 1; n < parts.length; n++) {
    const some = parts.slice(0, n).join("").trim();
    const longer = `${name}: ${some}${parts[n]}`;
    if ([...longer].length > 60 && !same.some((x) => x.detail && key(x.detail).startsWith(key(some)))) return `${name}: ${some}`;
  }
  return `${name}: ${detail}`;
}

/** All readings, most popular first: the order set in the panel. */
export const popularListings: Listing[] = listings;

/** The `n` most popular listings with distinct short names, for the home page. */
export function featuredListings(n: number): Listing[] {
  const seen = new Set<string>();
  return popularListings.filter((l) => {
    const key = shortTitle(l).toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, n);
}

export const listingById = (id: number | null) => (id === null ? undefined : listings.find((l) => l.id === id));

/** Recent five-star reviews of a readable length, newest first, at most one per listing where possible. */
export function featuredReviews(n: number): Review[] {
  const good = reviews
    .filter((r) => r.rating === 5 && r.text.length >= 80 && r.text.length <= 260 && r.name)
    .sort((a, b) => b.date.localeCompare(a.date));
  const picked: Review[] = [];
  const listingsSeen = new Set<number | null>();
  for (const r of good) {
    if (picked.length === n) break;
    if (listingsSeen.has(r.productId)) continue;
    listingsSeen.add(r.productId);
    picked.push(r);
  }
  for (const r of good) {
    if (picked.length === n) break;
    if (!picked.includes(r)) picked.push(r);
  }
  return picked;
}

/** A reading's star rating: the average of its reviews, or the shop's when it has none. Null when neither is known. */
export function listingRating(listing: Listing): number | null {
  const own = reviews.filter((r) => r.productId === listing.id);
  if (own.length) return own.reduce((sum, r) => sum + r.rating, 0) / own.length;
  return shopRating.average;
}
