/**
 * Etsy data as the site reads it. The JSON files in src/data/etsy/ are written by scripts/sync-etsy.ts (GitHub
 * Actions, every 6 hours) and read at build time; pages never call Etsy themselves.
 */
import listingsFile from "../data/etsy/listings.json";
import shopFile from "../data/etsy/shop.json";
import reviewsFile from "../data/etsy/reviews.json";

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
}

interface Synced {
  source: "seed" | "etsy-api";
  syncedAt: string | null;
}

export const listings = (listingsFile as Synced & { listings: Listing[] }).listings;
export const shop = shopFile as Synced & Shop;
export const reviews = (reviewsFile as Synced & { reviews: Review[] }).reviews;

/**
 * Link to a listing on Etsy. Every outbound Etsy link goes through here so the Share & Save format can be applied in
 * one place once it is confirmed (the shop's Share & Save credit only counts links made in Etsy's share format).
 */
export function etsyLink(listing: Listing): string {
  return listing.url;
}

/** The shop's per-sign tarot reading, matched by the sign's English name in the title (e.g. "Scorpio Tarot Reading"). */
export function readingForSign(englishName: string): Listing | undefined {
  const needle = `${englishName} tarot reading`.toLowerCase();
  return listings.find((l) => l.title.toLowerCase().includes(needle));
}

export function formatPrice(p: Listing["price"], localeTag: string): string {
  return new Intl.NumberFormat(localeTag, { style: "currency", currency: p.currency }).format(p.amount);
}
