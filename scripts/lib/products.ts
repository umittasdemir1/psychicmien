/**
 * WizyClub's catalogue (D1 `wizyclub`: products, product_texts, product_images; api/migrations/0011_products.sql), as
 * the sync scripts share it. The panel (WizyClub mode → Ürünler) writes it; nothing here changes its schema.
 */
import { createHash } from "node:crypto";

export const LANGS = ["en", "es", "tr", "ar", "ru"] as const;
export type Lang = (typeof LANGS)[number];

export interface ProductText {
  name: string;
  detail: string | null;
  description: string;
}

/**
 * The hash of a reading's English words, kept beside each translation (product_texts.source_hash): a translation is
 * made again only when it differs. The panel computes the same value when a translation is written by hand
 * (sha256 hex of name, detail and description joined by newlines, first 16 characters).
 */
export const textHash = (en: ProductText): string =>
  createHash("sha256").update(`${en.name}\n${en.detail ?? ""}\n${en.description}`).digest("hex").slice(0, 16);

/** The hash of a form's own English words as stored (product_texts.form, JSON), kept beside each translation (form_hash);
 * the panel computes the same. */
export const jsonHash = (json: string): string => createHash("sha256").update(json).digest("hex").slice(0, 16);

/** Etsy's title split as the site always showed it: the name before " - " / " | " (without "Same Hour"), then the rest. */
export function splitEtsyTitle(title: string): { name: string; detail: string | null } {
  const parts = title.split(/\s+[-|–]\s+/);
  const head = parts[0]!.trim();
  const name = head.replace(/\bsame hour\s*/gi, "").trim() || head;
  const detail = parts.slice(1).join(" · ").replace(/\bsame hour\s*/gi, "").trim() || null;
  return { name, detail };
}

/** Unix seconds, as every timestamp in WizyClub's database. */
export const now = () => Math.floor(Date.now() / 1000);
