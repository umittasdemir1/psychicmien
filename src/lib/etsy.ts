/**
 * Etsy data as the site reads it. The JSON files in src/data/etsy/ are written by scripts/sync-etsy.ts (GitHub
 * Actions, every 6 hours) and read at build time; pages never call Etsy themselves.
 */
import listingsFile from "../data/etsy/listings.json";
import shopFile from "../data/etsy/shop.json";
import reviewsFile from "../data/etsy/reviews.json";
import translationsFile from "../data/etsy/translations.json";
import type { Locale } from "../i18n/locales";
import { SALE, SITE } from "../config/site";

export interface ListingImage {
  /** ~570 px wide, for cards. */
  small: string;
  full: string;
}

export interface Listing {
  /** Etsy listing id; 0 only in the seed data. */
  id: number;
  title: string;
  description: string;
  url: string;
  price: { amount: number; currency: string };
  tags: string[];
  images: ListingImage[];
  favorites: number | null;
}

/** The same Etsy picture in another of Etsy's fixed sizes (570xN, 794xN, 1140xN, 300x300, ...), from its fullxfull URL. */
export const etsySized = (fullUrl: string, size: string) => fullUrl.replace("il_fullxfull.", `il_${size}.`);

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
  listingId: number | null;
  /** The buyer's first name and last initial ("Sarah M."), from the panel's orders; null when unknown. */
  name?: string | null;
}

interface Synced {
  source: "seed" | "etsy-api";
  syncedAt: string | null;
}

export const listings = (listingsFile as Synced & { listings: Listing[] }).listings;
export const shop = shopFile as Synced & Shop;
export const reviews = (reviewsFile as Synced & { reviews: Review[] }).reviews;

/**
 * Etsy's Share & Save format: links on the shop's own subdomain (https://psychicmien.etsy.com/...), the form Etsy gives
 * when the shop shares a listing; the shop's Share & Save credit only counts links made this way. Every outbound Etsy
 * link goes through etsyLink() or etsyShopLink().
 */
const SHARE_ORIGIN = `https://${SITE.etsyShopName.toLowerCase()}.etsy.com`;

/** A listing on Etsy, Share & Save form: https://psychicmien.etsy.com/listing/{id}/{slug}. */
export function etsyLink(listing: Listing): string {
  const path = listing.url ? new URL(listing.url).pathname : `/listing/${listing.id}`;
  return `${SHARE_ORIGIN}${path}`;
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
export const saleAmount = (amount: number): number => Math.round(amount * (100 - SALE.percent)) / 100;

/** A listing's price after the sale. */
export const salePrice = (p: Listing["price"]): Listing["price"] => ({ ...p, amount: saleAmount(p.amount) });

/** Short display name: the part of the Etsy title before " - " or " | ", without the "Same Hour" marketing prefix. */
export function shortTitle(listing: Listing): string {
  const head = listing.title.split(/\s+[-|–]\s+/)[0]!.trim();
  return head.replace(/\bsame hour\s*/gi, "").trim() || head;
}

/** The rest of the Etsy title after the short name, if any (e.g. "Soulmate, Twin Flame and Relationship Guidance"). */
export function titleDetail(listing: Listing): string | null {
  const parts = listing.title.split(/\s+[-|–]\s+/);
  const rest = parts.slice(1).join(" · ").replace(/\bsame hour\s*/gi, "").trim();
  return rest || null;
}

/** A reading's texts as a page in `lang` shows them, and the language they are really in. */
export interface ListingText {
  name: string;
  detail: string | null;
  description: string;
  /** "en" when no translation exists yet for `lang` (the page then shows the English text). */
  lang: Locale;
}

const translations = (translationsFile as { listings: Record<string, { texts: Partial<Record<Locale, Omit<ListingText, "lang">>> }> }).listings;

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

/** The reading's name, detail line and description in `lang` (scripts/translate-listings.ts), else in English. */
export function listingText(listing: Listing, lang: Locale): ListingText {
  const tr = lang === "en" ? undefined : translations[String(listing.id)]?.texts[lang];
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

export const categoriesOf = (listing: Listing): Category[] => CATEGORIES.filter((c) => matches(c, listing));

/**
 * The one reading type that best names a listing ("Love reading", "Tarot reading"): matched against its short title
 * first, most specific type first, then against the full title.
 */
const MAIN_ORDER: Category[] = ["coffee", "dream", "akashic", "yesno", "timing", "love", "career", "blind", "tarot", "psychic", "soulmate"];
export const mainCategory = (listing: Listing): Category | undefined => {
  const short = shortTitle(listing);
  return MAIN_ORDER.find((c) => CATEGORY_RULES[c].re.test(short)) ?? MAIN_ORDER.find((c) => matches(c, listing));
};

/** The reading types that have at least one listing, in CATEGORIES order (menu and filter chips). */
export const readingCategories: Category[] = CATEGORIES.filter((c) => listings.some((l) => categoriesOf(l).includes(c)));

/** All listings, most favourited first (Etsy's own order breaks ties). */
export const popularListings: Listing[] = listings
  .map((l, i) => ({ l, i }))
  .sort((a, b) => (b.l.favorites ?? 0) - (a.l.favorites ?? 0) || a.i - b.i)
  .map(({ l }) => l);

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
    if (listingsSeen.has(r.listingId)) continue;
    listingsSeen.add(r.listingId);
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
  const own = reviews.filter((r) => r.listingId === listing.id);
  if (own.length) return own.reduce((sum, r) => sum + r.rating, 0) / own.length;
  return shop.reviewAverage ?? null;
}

export const shopReviewsUrl = () => `${etsyShopLink()}#reviews`;
