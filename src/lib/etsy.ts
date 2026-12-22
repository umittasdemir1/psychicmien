/**
 * The shop's data as the site reads it, at build time only; pages never call D1 or Etsy themselves.
 * - The readings: WizyClub's own catalogue (D1, edited in the panel: WizyClub mode → Ürünler), written to
 *   src/data/shop/products.json by scripts/sync-products.ts, with their translations. Etsy is no longer their source.
 * - The shop's Etsy figures and reviews: src/data/etsy/ (scripts/sync-etsy.ts, every 6 hours).
 */
import productsFile from "../data/shop/products.json";
import shopFile from "../data/etsy/shop.json";
import reviewsFile from "../data/etsy/reviews.json";
import type { Locale } from "../i18n/locales";
import { saleCut, SITE } from "../config/site";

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
  /** The same reading on Etsy, only to tie Etsy's reviews to it; null when it is not on Etsy. Never shown. */
  etsyId: number | null;
  /** Ids it had before its code (the Etsy listing id it was imported with): old links and saved carts find it. */
  oldIds: number[];
  /** English name ("Love Tarot Reading") and the line under it, or null. */
  name: string;
  detail: string | null;
  /** name - detail, as the reading-type rules read it. */
  title: string;
  description: string;
  /** The same reading on Etsy, or "" when it is not on Etsy. */
  url: string;
  price: { amount: number; currency: string };
  tags: string[];
  images: ListingImage[];
  favorites: number | null;
  /** Reading types set in the panel; empty = found from the name (categoriesOf). */
  categories: string[];
  /** The other languages' words (scripts/translate-products.ts or the panel); a missing one shows the English. */
  texts: Partial<Record<Locale, Omit<ListingText, "lang">>>;
}

/**
 * A reading's picture in one of the sizes pages use (570xN, 794xN, 1140xN, 300x300). WizyClub's own pictures
 * (img.wizyclub.com, uploaded in the panel: a folder with 1140/794/570 wide and a 300 square) and Etsy's (its server
 * makes the size from the fullxfull URL); any other address is used as it is.
 */
export const etsySized = (fullUrl: string, size: "570xN" | "794xN" | "1140xN" | "300x300") =>
  fullUrl.startsWith("https://img.wizyclub.com/")
    ? fullUrl.replace(/\/1140\.(webp|jpg)$/, `/${parseInt(size, 10)}.$1`)
    : fullUrl.replace("il_fullxfull.", `il_${size}.`);

export interface Shop {
  id: number | null;
  name: string;
  url: string;
  iconUrl: string | null;
  bannerUrl: string | null;
  announcement: string | null;
  reviewCount: number | null;
  reviewAverage: number | null;
  salesCount: number | null;
}

export interface Review {
  rating: number;
  text: string;
  /** ISO date (yyyy-mm-dd). */
  date: string;
  /** The reading reviewed (its code), found from Etsy's listing id; null when it is not one of the site's readings. */
  productId: number | null;
  /** The buyer's first name and last initial ("Sarah M."), from the panel's orders; null when unknown. */
  name?: string | null;
}

interface Synced {
  source: "seed" | "etsy-api";
  syncedAt: string | null;
}

/** The active readings, in the panel's order (most popular first). */
export const listings = (productsFile as { listings: Listing[] }).listings;
export const shop = shopFile as Synced & Shop;
const byEtsyId = new Map(listings.flatMap((l) => (l.etsyId ? [[l.etsyId, l.id] as const] : [])));
/** Etsy's reviews (src/data/etsy/reviews.json, by Etsy listing id), each tied to the site's reading it is about. */
export const reviews: Review[] = (reviewsFile as Synced & { reviews: (Omit<Review, "productId"> & { listingId: number | null })[] }).reviews
  .map(({ listingId, ...r }) => ({ ...r, productId: (listingId !== null && byEtsyId.get(listingId)) || null }));

/**
 * Etsy's Share & Save format: links on the shop's own subdomain (https://psychicmien.etsy.com/...), the form Etsy gives
 * when the shop shares a listing; the shop's Share & Save credit only counts links made this way. Every outbound Etsy
 * link goes through etsyLink() or etsyShopLink().
 */
const SHARE_ORIGIN = `https://${SITE.etsyShopName.toLowerCase()}.etsy.com`;

/** A listing on Etsy, Share & Save form: https://psychicmien.etsy.com/listing/{id}/{slug}. */
export function etsyLink(listing: Listing): string {
  return listing.url ? `${SHARE_ORIGIN}${new URL(listing.url).pathname}` : etsyShopLink();
}

/** The shop on Etsy, Share & Save form (the subdomain is the shop's home page). */
export const etsyShopLink = (): string => `${SHARE_ORIGIN}/`;

/** The shop's per-sign tarot reading, matched by the sign's English name in the title (e.g. "Scorpio Tarot Reading"). */
export function readingForSign(englishName: string): Listing | undefined {
  const needle = `${englishName} tarot reading`.toLowerCase();
  return listings.find((l) => l.title.toLowerCase().includes(needle));
}

export function formatPrice(p: Listing["price"], localeTag: string): string {
  return new Intl.NumberFormat(localeTag, { style: "currency", currency: p.currency, currencyDisplay: "narrowSymbol" }).format(p.amount);
}

/** A price with the site-wide sale (SALE in src/config/site.ts) taken off, to the cent. */
export const saleAmount = (amount: number): number => saleCut(amount);

/** A listing's price after the sale. */
export const salePrice = (p: Listing["price"]): Listing["price"] => ({ ...p, amount: saleAmount(p.amount) });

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

/**
 * The site names no marketplace in its words (user's rule, 2026-12-20; only the trademark notice does): the shop's
 * texts say a reading comes "through Etsy Messages", the page says "by message". Each language's phrasings, as the
 * listings and their translations write them; the data itself stays as Etsy has it.
 */
const UNBRAND: [RegExp, string][] = [
  [/Etsy [Mm]esajları üzerinden/g, "mesajla"], // tr
  [/Etsy [Mm]esajları/g, "mesajlar"],
  [/(?:los )?[Mm]ensajes de Etsy/g, "mensajes"], // es
  [/رسائل Etsy/g, "الرسائل"], // ar
  [/(сообщени[а-я]*) (?:на )?Etsy/g, "$1"], // ru
  [/Etsy [Mm]essages/g, "messages"], // en
];
const unbrand = (text: string) => UNBRAND.reduce((t, [re, to]) => t.replace(re, to), text);

/** The reading's name, detail line and description in `lang` (scripts/translate-products.ts), else in English. */
export function listingText(listing: Listing, lang: Locale): ListingText {
  const tr = lang === "en" ? undefined : listing.texts[lang];
  const text = tr ? { ...tr, lang } : { name: shortTitle(listing), detail: titleDetail(listing), description: listing.description, lang: "en" as const };
  return { ...text, description: unbrand(text.description), detail: text.detail && unbrand(text.detail) };
}

export const CATEGORIES = ["love", "soulmate", "career", "tarot", "blind", "psychic", "yesno", "timing", "dream", "akashic", "coffee"] as const;
export type Category = (typeof CATEGORIES)[number];

/**
 * How a listing falls into a type. Most types go by the reading's own name (shortTitle: "Love Tarot Reading"), not by
 * the long list of keywords after it on Etsy ("... Love, Career and Future Predictions"), so a coffee reading is not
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

/** The shop owner's photo at a sensible size (Etsy serves resized variants of the shop icon). */
export function shopPhoto(size: 180 | 300 | 500 = 500): string | null {
  return shop.iconUrl ? shop.iconUrl.replace("isla_fullxfull", `isla_${size}x${size}`) : null;
}

/** The shop's reviews page on Etsy. */
/**
 * A listing's star rating: the average of its reviews among the synced ones, or the shop's average when it has
 * none. Null when neither is known.
 */
export function listingRating(listing: Listing): number | null {
  const own = reviews.filter((r) => r.productId === listing.id);
  if (own.length) return own.reduce((sum, r) => sum + r.rating, 0) / own.length;
  return shop.reviewAverage ?? null;
}

export const shopReviewsUrl = () => `${etsyShopLink()}#reviews`;
