/**
 * Shop reviews from the Etsy API (D60) instead of the bundled export (src/data/reviews.json, last review 2026-09-08).
 *
 * Cost: getReviewsByShop in pages of 100 (≈ 6 requests for the whole shop), every 6 hours. A full read (not only new
 * ones) also catches edited and removed reviews, and keeps Etsy content no older than 24 hours (API Terms).
 * The list is stored as one app_cache row ("reviews_api", same shape as the old export) and written only when it
 * changed; catalog.refreshCatalog swaps it in everywhere (reviews page, badge, assistant, listing stats).
 * The API gives no reviewer name: it is taken from the old export (same date, stars and text) or from the order.
 */
import type { Db } from "@/lib/storage/db";
import { bumpVersion } from "@/lib/storage/version";
import { REVIEWS, REVIEWS_KEY, saveReviews, type Review } from "@/lib/catalog";
import bundled from "@/data/reviews.json";
import type { EtsyClient } from "./client";
import { EtsyApiError, paginate } from "./client";
import { decodeEntities } from "./text";
import type { RawReview } from "./types";

export const REVIEWS_SYNC_KEY = "etsy_reviews_sync";
const EVERY_MS = 6 * 3_600_000;
const RETRY_MS = 30 * 60_000;

export interface ReviewsSyncState {
  checkedAt: number;
  ok: boolean;
  count?: number;
  changed?: boolean;
  requests?: number;
  error?: string;
}

const DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" });
const dayOf = (sec: number | null | undefined) => (typeof sec === "number" && sec > 0 ? DAY.format(new Date(sec * 1000)) : null);
const sameKey = (date: string | null, stars: number | null, message: string | null) => `${date}|${stars}|${(message ?? "").trim()}`;

export async function readReviewsState(db: Db): Promise<ReviewsSyncState | null> {
  const r = await db.prepare("SELECT value FROM app_cache WHERE key = ?").bind(REVIEWS_SYNC_KEY).first<{ value: string }>().catch(() => null);
  try {
    return r ? (JSON.parse(r.value) as ReviewsSyncState) : null;
  } catch {
    return null;
  }
}

async function writeState(db: Db, s: ReviewsSyncState) {
  await db
    .prepare("INSERT INTO app_cache (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at")
    .bind(REVIEWS_SYNC_KEY, JSON.stringify(s), Math.floor(s.checkedAt / 1000))
    .run();
}

/** transaction id → receipt id, from the stored API orders (only for ids not already known). */
async function receiptsFor(db: Db, txIds: number[]): Promise<Map<number, number>> {
  const out = new Map<number, number>();
  for (let i = 0; i < txIds.length; i += 90) {
    const chunk = txIds.slice(i, i + 90);
    const { results } = await db
      .prepare(
        `SELECT r.receipt_id AS receipt_id, json_extract(t.value, '$.transaction_id') AS tid FROM etsy_api_receipts r, json_each(r.data_json, '$.transactions') t WHERE json_extract(t.value, '$.transaction_id') IN (${chunk.map(() => "?").join(",")})`,
      )
      .bind(...chunk)
      .all<{ receipt_id: number; tid: number }>();
    for (const r of results) out.set(Number(r.tid), Number(r.receipt_id));
  }
  return out;
}

async function namesFor(db: Db, orderIds: number[]): Promise<Map<number, string>> {
  const out = new Map<number, string>();
  for (let i = 0; i < orderIds.length; i += 90) {
    const chunk = orderIds.slice(i, i + 90);
    const { results } = await db
      .prepare(`SELECT order_id, name FROM order_index WHERE order_id IN (${chunk.map(() => "?").join(",")}) AND name IS NOT NULL`)
      .bind(...chunk)
      .all<{ order_id: number; name: string }>()
      .catch(() => ({ results: [] as { order_id: number; name: string }[] }));
    for (const r of results) out.set(Number(r.order_id), r.name);
  }
  return out;
}

/** API reviews → the panel's Review list (newest first), reusing what the previous list already knew. */
export async function toReviews(db: Db, raw: RawReview[], previous: readonly Review[]): Promise<Review[]> {
  const prevByTx = new Map(previous.filter((r) => r.transactionId).map((r) => [r.transactionId!, r]));
  const old = new Map((bundled as Review[]).map((r) => [sameKey(r.date, r.stars, r.message), r]));
  const seen = new Set<number>();
  const rows = raw.filter((r) => typeof r.transaction_id === "number" && !seen.has(r.transaction_id) && seen.add(r.transaction_id));
  const unknown = rows.map((r) => r.transaction_id!).filter((t) => !prevByTx.get(t)?.orderId);
  const receipts = unknown.length ? await receiptsFor(db, unknown) : new Map<number, number>();
  const list: Review[] = rows.map((r) => {
    const tx = r.transaction_id!;
    const date = dayOf(r.created_timestamp);
    const stars = typeof r.rating === "number" && r.rating >= 1 && r.rating <= 5 ? r.rating : null;
    const message = typeof r.review === "string" && r.review.trim() ? decodeEntities(r.review) : null;
    const before = prevByTx.get(tx) ?? old.get(sameKey(date, stars, message));
    return {
      reviewer: before?.reviewer ?? null,
      date,
      stars,
      message,
      orderId: before?.orderId ?? receipts.get(tx) ?? null,
      transactionId: tx,
      listingId: typeof r.listing_id === "number" ? r.listing_id : null,
      image: typeof r.image_url_fullxfull === "string" && /^https:\/\/i\.etsystatic\.com\//.test(r.image_url_fullxfull) ? r.image_url_fullxfull : null,
    };
  });
  const needName = list.filter((r) => !r.reviewer && r.orderId).map((r) => r.orderId!);
  if (needName.length) {
    const names = await namesFor(db, needName);
    for (const r of list) if (!r.reviewer && r.orderId) r.reviewer = names.get(r.orderId) ?? null;
  }
  return list.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}

export type ReviewsSyncResult =
  | { ran: false; reason: "fresh" | "not_connected" }
  | { ran: true; ok: true; count: number; changed: boolean; requests: number }
  | { ran: true; ok: false; error: string };

export async function syncReviews(db: Db, client: { client: EtsyClient; shopId: number } | null, { now = Date.now() } = {}): Promise<ReviewsSyncResult> {
  if (!client || client.client.mode !== "live") return { ran: false, reason: "not_connected" };
  const last = await readReviewsState(db);
  if (last && now - last.checkedAt < (last.ok ? EVERY_MS : RETRY_MS)) return { ran: false, reason: "fresh" };
  let requests = 0;
  try {
    const { items, truncated } = await paginate(
      (offset, limit) => {
        requests++;
        return client.client.getReviewsByShop(client.shopId, { limit, offset });
      },
      { pageSize: 100, maxPages: 20 },
    );
    if (truncated) throw new Error("too_many_reviews");
    // the shop has hundreds of reviews: an empty answer is a fault, never "all reviews were removed"
    if (!items.length) throw new Error("no_reviews");
    const list = await toReviews(db, items, REVIEWS);
    const changed = JSON.stringify(list) !== JSON.stringify(REVIEWS);
    if (changed) {
      await saveReviews(db, list, now);
      await bumpVersion(db, "data_version"); // listing stats carry review counts and stars
    }
    await writeState(db, { checkedAt: now, ok: true, count: list.length, changed, requests });
    return { ran: true, ok: true, count: list.length, changed, requests };
  } catch (e) {
    const error = e instanceof EtsyApiError ? `Etsy ${e.status}` : e instanceof Error ? e.message.slice(0, 120) : "error";
    await writeState(db, { checkedAt: now, ok: false, requests, error }).catch(() => undefined);
    return { ran: true, ok: false, error };
  }
}

export { REVIEWS_KEY };
