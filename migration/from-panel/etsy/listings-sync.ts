/**
 * The panel's catalog read from the Etsy API (D57) instead of the owner's CSV upload.
 *
 * Cost: one request for the whole shop — getListingsByShop(state=active, limit=100, includes=Images) returns the
 * listings and their images together (an association costs no extra request); a second page only past 100 listings.
 * When: at most every 6 hours from the minute cron (Etsy API Terms: displayed listing content no older than six
 * hours), or when the owner presses "Etsy'den yenile" (at most once a minute). Only the live Worker calls Etsy — it
 * alone holds the keys and refreshes the OAuth token; the local panel copies the result (scripts/local.mjs).
 * The catalog row is written only when something changed, so an unchanged shop costs one small status write.
 */
import type { Db } from "@/lib/storage/db";
import type { EtsyClient } from "./client";
import { EtsyApiError, paginate, type RateLimitSnapshot } from "./client";
import { parseMoney, toDecimalString } from "./money";
import type { RawListing } from "./types";
import { decodeEntities } from "./text";
export { decodeEntities };
import type { ExportListing } from "@/lib/listings-export";
import { LISTINGS, saveCatalog } from "@/lib/catalog";

export const SYNC_KEY = "etsy_listings_sync";
export const API_SOURCE = "Etsy API";
export const SYNC_EVERY_MS = 6 * 3_600_000;
export const MANUAL_MIN_GAP_MS = 60_000;

export interface SyncStatus {
  checkedAt: number; // ms, last attempt
  ok: boolean;
  count?: number;
  changed?: boolean;
  requests?: number;
  error?: string;
  remainingToday?: number | null;
  limitPerDay?: number | null;
}

const count = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);

/** One API listing → the catalog shape the whole panel already uses (same fields as a CSV row, plus id/views/favorites). */
export function mapApiListing(r: RawListing): ExportListing | null {
  if (typeof r.listing_id !== "number" || typeof r.title !== "string" || !r.title.trim()) return null;
  const money = parseMoney(r.price ?? null);
  const images = [...(r.images ?? [])]
    .filter((i) => typeof i.url_fullxfull === "string" && /^https:\/\/i\.etsystatic\.com\//.test(i.url_fullxfull))
    .sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))
    .slice(0, 10)
    .map((i) => i.url_fullxfull!);
  const strs = (v: string[] | null | undefined) => (Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()).map(decodeEntities) : []);
  const sku = strs(r.skus)[0]?.trim() || null;
  return {
    title: decodeEntities(r.title).trim(),
    description: decodeEntities(r.description ?? ""),
    price: money ? toDecimalString(money) : "",
    currency: money?.currency ?? "",
    quantity: count(r.quantity),
    tags: strs(r.tags),
    materials: strs(r.materials),
    images,
    // Option names/values need getListingInventory (one request per listing); every listing here has none (D57).
    variations: [],
    sku,
    listingId: String(r.listing_id),
    views: count(r.views),
    favorites: count(r.num_favorers),
    url: typeof r.url === "string" && /^https:\/\/www\.etsy\.com\//.test(r.url) ? r.url : null,
  };
}

/** Stable order (SKU, then title) so a re-read with the same listings does not reshuffle the panel's per-listing caches. */
export function toCatalog(raw: RawListing[]): ExportListing[] {
  const seen = new Set<number>();
  const out: ExportListing[] = [];
  for (const r of raw) {
    if (typeof r.listing_id !== "number" || seen.has(r.listing_id)) continue; // offset pages can overlap
    seen.add(r.listing_id);
    const l = mapApiListing(r);
    if (l) out.push(l);
  }
  return out.sort((a, b) => (a.sku ?? "￿").localeCompare(b.sku ?? "￿") || a.title.localeCompare(b.title));
}

export async function readSyncStatus(db: Db): Promise<SyncStatus | null> {
  const r = await db.prepare("SELECT value FROM app_cache WHERE key = ?").bind(SYNC_KEY).first<{ value: string }>().catch(() => null);
  try {
    return r ? (JSON.parse(r.value) as SyncStatus) : null;
  } catch {
    return null;
  }
}

async function writeSyncStatus(db: Db, s: SyncStatus) {
  await db
    .prepare("INSERT INTO app_cache (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at")
    .bind(SYNC_KEY, JSON.stringify(s), Math.floor(s.checkedAt / 1000))
    .run();
}

export type SyncResult =
  | { ran: false; reason: "fresh" | "too_soon" | "not_connected" }
  | { ran: true; ok: true; count: number; changed: boolean; requests: number }
  | { ran: true; ok: false; error: string };

/**
 * Reads the shop's active listings from Etsy and makes them the catalog. `force` (owner button) skips the 6-hour wait
 * but not the one-minute gap. `client` is null when Etsy is not connected (nothing is called, nothing changes).
 */
export async function syncListings(
  db: Db,
  client: { client: EtsyClient; shopId: number } | null,
  { force = false, now = Date.now() }: { force?: boolean; now?: number } = {},
): Promise<SyncResult> {
  if (!client || client.client.mode !== "live") return { ran: false, reason: "not_connected" };
  const last = await readSyncStatus(db);
  if (last) {
    const age = now - last.checkedAt;
    if (age < MANUAL_MIN_GAP_MS) return { ran: false, reason: "too_soon" };
    if (!force && last.ok && age < SYNC_EVERY_MS) return { ran: false, reason: "fresh" };
    // after a failure the cron retries in 30 minutes, not every minute
    if (!force && !last.ok && age < 30 * 60_000) return { ran: false, reason: "fresh" };
  }

  let requests = 0;
  try {
    const { items, truncated } = await paginate(
      (offset, limit) => {
        requests++;
        return client.client.getListingsByShop(client.shopId, { state: "active", limit, offset, includes: ["Images"] });
      },
      { pageSize: 100, maxPages: 10 },
    );
    const listings = toCatalog(items);
    // An empty or cut-off answer never replaces the catalog (the shop always has active listings).
    if (!listings.length) throw new Error("no_active_listings");
    if (truncated) throw new Error("too_many_listings");
    const changed = JSON.stringify(listings) !== JSON.stringify(LISTINGS);
    if (changed) await saveCatalog(db, listings, API_SOURCE, now);
    await writeSyncStatus(db, { checkedAt: now, ok: true, count: listings.length, changed, requests, ...rate });
    return { ran: true, ok: true, count: listings.length, changed, requests };
  } catch (e) {
    const error = e instanceof EtsyApiError ? `Etsy ${e.status}` : e instanceof Error ? e.message.slice(0, 120) : "error";
    await writeSyncStatus(db, { checkedAt: now, ok: false, requests, error, ...rate }).catch(() => undefined);
    return { ran: true, ok: false, error };
  }
}

/** Last rate-limit headers seen in this isolate (set by the client's onRateLimit; stored with the sync status). */
let rate: Pick<SyncStatus, "remainingToday" | "limitPerDay"> = {};
export const noteRateLimit = (s: RateLimitSnapshot) => {
  rate = { remainingToday: s.remainingToday, limitPerDay: s.limitPerDay };
};
