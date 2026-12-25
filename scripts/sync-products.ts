/**
 * The site's readings and reviews, from WizyClub's own catalogue in D1 (products, product_texts, product_images, reviews;
 * edited in the panel: WizyClub mode → Ürünler) into src/data/shop/products.json and reviews.json, which the build
 * (src/lib/shop.ts) and the Whop
 * prices (scripts/sync-whop.ts, run after this in the same job) both read. Only active readings are written, in the
 * panel's order. Runs after scripts/translate-products.ts, so new English words go out with their translations.
 *
 * A reading is known by its code (products.id, e.g. 110008; its SKU is WZ110008, migration 0012) and its page is
 * /{lang}/readings/{slug}-{code}/, the slug made from the English name. When a name changes, the old slug is kept in
 * pastSlugs and the build sends it on to the new address; the ids a reading had before its code (oldIds) too.
 *
 * Without CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID, or when D1 cannot be read, the file on disk stays. An empty
 * answer never replaces a working catalogue. The file is rewritten only when its content changed.
 */
import { readFile, writeFile } from "node:fs/promises";
import { D1, d1Query } from "./lib/d1.ts";
import { LANGS, type Lang, type ProductText } from "./lib/products.ts";

const OUT = new URL("../src/data/shop/products.json", import.meta.url);
const FORMS = new URL("../src/data/shop/forms.json", import.meta.url);
const REVIEWS_OUT = new URL("../src/data/shop/reviews.json", import.meta.url);

interface Row { id: number; sku: string; price_cents: number; prices: string | null; categories: string; tags: string; form: string; form_fields: string | null }
interface TextRow extends ProductText { product_id: number; lang: Lang; form: string | null }
interface ImageRow { product_id: number; url: string }
interface OldRow { old_id: number; product_id: number }
interface ReviewRow { product_id: number | null; rating: number; text: string; name: string | null; date: string }
interface Written { id: number; slug: string; pastSlugs?: string[] }

/** The page address's words, from the English name: "Love & Soulmate Tarot" → "love-soulmate-tarot"; whole words, at
 * most 60 characters. */
function slugOf(name: string): string {
  const words = name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  let slug = "";
  for (const w of words) {
    if (slug && slug.length + 1 + w.length > 60) break;
    slug = slug ? `${slug}-${w}` : w.slice(0, 60);
  }
  return slug || "reading";
}

/** The card size (570 wide) of a picture on img.wizyclub.com (a folder per picture: 1140, 794, 570 wide, 300 square). */
const smallOf = (url: string) => url.replace(/\/1140\.(webp|jpg)$/, "/570.$1");

async function main() {
  const q = <T>(sql: string) => d1Query<T>(D1.wizyclub, sql);
  const products = await q<Row>(
    "SELECT id, sku, price_cents, prices, categories, tags, form, form_fields FROM products WHERE status = 'active' ORDER BY position, id",
  );
  if (!products) return console.log("No Cloudflare keys: the readings on disk stay");
  if (products.length === 0) throw new Error("No active readings in D1; nothing written");
  const ids = new Set(products.map((p) => p.id));
  // all rows of the active readings; a catalogue of a few dozen readings fits one answer
  const texts = (await q<TextRow>("SELECT product_id, lang, name, detail, description, form FROM product_texts"))!.filter((t) => ids.has(t.product_id));
  const images = (await q<ImageRow>("SELECT product_id, url FROM product_images ORDER BY product_id, position, id"))!.filter((i) => ids.has(i.product_id));
  const oldIds = (await q<OldRow>("SELECT old_id, product_id FROM product_old_ids ORDER BY old_id"))!;
  const old = await readFile(OUT, "utf8").then((s) => JSON.parse(s) as { listings?: Written[] }, () => null);
  // a page that was at another address keeps it as a permanent redirect (the build's _redirects): a renamed reading
  const before = new Map((old?.listings ?? []).map((l) => [l.id, l]));

  const listings = products.flatMap((p) => {
    const own = texts.filter((t) => t.product_id === p.id);
    const en = own.find((t) => t.lang === "en");
    if (!en) {
      console.warn(`${p.id}: no English words, left out`);
      return [];
    }
    const other = Object.fromEntries(
      LANGS.filter((l) => l !== "en").flatMap((l) => {
        const t = own.find((x) => x.lang === l);
        return t ? [[l, { name: t.name, detail: t.detail, description: t.description }]] : [];
      }),
    );
    const slug = slugOf(en.name);
    const was = before.get(p.id);
    const pastSlugs = [...new Set([...(was?.pastSlugs ?? []), ...(was?.slug && was.slug !== slug ? [was.slug] : [])])].filter((s) => s !== slug);
    return [{
      id: p.id,
      sku: p.sku,
      slug,
      ...(pastSlugs.length ? { pastSlugs } : {}),
      // the ids it had before its code: old links and saved carts still find it
      oldIds: oldIds.filter((o) => o.product_id === p.id).map((o) => o.old_id),
      name: en.name,
      detail: en.detail,
      // the full title as the reading-type rules read it (src/lib/shop.ts)
      title: en.detail ? `${en.name} - ${en.detail}` : en.name,
      description: en.description,
      price: { amount: p.price_cents / 100, currency: "USD" },
      // its prices in the other currencies it is sold in (src/config/pay.ts)
      prices: p.prices ? (JSON.parse(p.prices) as Record<string, number>) : {},
      categories: JSON.parse(p.categories) as string[],
      tags: JSON.parse(p.tags) as string[],
      images: images.filter((i) => i.product_id === p.id).map((i) => ({ small: smallOf(i.url), full: i.url })),
      favorites: null,
      // what it asks the client: its form and what the panel changed for it (src/lib/forms.ts)
      form: {
        kind: p.form,
        ...(p.form_fields ? { fields: JSON.parse(p.form_fields) as unknown } : {}),
        ...(en.form ? { texts: Object.fromEntries(LANGS.flatMap((l) => { const f = own.find((t) => t.lang === l)?.form; return f ? [[l, JSON.parse(f) as unknown]] : []; })) } : {}),
      },
      texts: other,
    }];
  });

  await writeForms(q);
  await writeReviews(q);
  if (old && JSON.stringify(old.listings) === JSON.stringify(listings)) return console.log(`${listings.length} readings, unchanged`);
  await writeFile(OUT, `${JSON.stringify({ source: "wizyclub", syncedAt: new Date().toISOString(), listings }, null, 1)}\n`);
  console.log(`${listings.length} readings written`);
}

/** The ready forms (D1 forms, migration 0028) into src/data/shop/forms.json, when they changed. */
async function writeForms(q: <T>(sql: string) => Promise<T[] | null>) {
  const rows = (await q<{ id: string; fields: string; texts: string }>("SELECT id, fields, texts FROM forms ORDER BY position"))!;
  if (!rows.some((r) => r.id === "general")) throw new Error("No general form in D1; nothing written");
  const json = `${JSON.stringify({ forms: Object.fromEntries(rows.map((r) => [r.id, { fields: JSON.parse(r.fields), texts: JSON.parse(r.texts) }])) }, null, 1)}\n`;
  if (json !== (await readFile(FORMS, "utf8").catch(() => ""))) await writeFile(FORMS, json);
}

/**
 * The shop's reviews (D1 reviews, migration 0013: the Etsy shop's, imported once on 2026-12-22, then the site's own),
 * newest first, without the hidden ones, into src/data/shop/reviews.json: every one counts in the shop's rating, the
 * pages show those with words. Written only when they changed.
 */
async function writeReviews(q: <T>(sql: string) => Promise<T[] | null>) {
  const rows = await q<ReviewRow>("SELECT product_id, rating, text, name, date FROM reviews WHERE hidden = 0 ORDER BY date DESC, id DESC");
  if (!rows?.length) return console.log("No reviews in D1: the reviews on disk stay");
  const reviews = rows.map((r) => ({ rating: r.rating, text: r.text, date: r.date, productId: r.product_id, name: r.name }));
  const old = await readFile(REVIEWS_OUT, "utf8").then((s) => JSON.parse(s) as { reviews?: unknown }, () => null);
  if (old && JSON.stringify(old.reviews) === JSON.stringify(reviews)) return console.log(`${reviews.length} reviews, unchanged`);
  await writeFile(REVIEWS_OUT, `${JSON.stringify({ syncedAt: new Date().toISOString(), reviews }, null, 1)}\n`);
  console.log(`${reviews.length} reviews written`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
