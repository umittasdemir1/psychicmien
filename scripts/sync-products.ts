/**
 * The site's readings, from WizyClub's own catalogue in D1 (products, product_texts, product_images; edited in the
 * panel: WizyClub mode → Ürünler) into src/data/shop/products.json, which the build (src/lib/etsy.ts) and the Whop
 * prices (scripts/sync-whop.ts, run after this in the same job) both read. Only active readings are written, in the
 * panel's order. Runs after scripts/translate-products.ts, so new English words go out with their translations.
 *
 * Without CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID, or when D1 cannot be read, the file on disk stays. An empty
 * answer never replaces a working catalogue. The file is rewritten only when its content changed.
 */
import { readFile, writeFile } from "node:fs/promises";
import { D1, d1Query } from "./lib/d1.ts";
import { LANGS, type Lang, type ProductText } from "./lib/products.ts";

const OUT = new URL("../src/data/shop/products.json", import.meta.url);

interface Row { id: number; price_cents: number; categories: string; tags: string; etsy_url: string | null }
interface TextRow extends ProductText { product_id: number; lang: Lang }
interface ImageRow { product_id: number; url: string }

/** The card size (570 wide): WizyClub's own pictures (img.wizyclub.com, a folder per picture) and Etsy's come in it. */
const smallOf = (url: string) =>
  url.startsWith("https://img.wizyclub.com/") ? url.replace(/\/1140\.(webp|jpg)$/, "/570.$1") : url.replace("il_fullxfull.", "il_570xN.");

async function main() {
  const q = <T>(sql: string) => d1Query<T>(D1.wizyclub, sql);
  const products = await q<Row>(
    "SELECT id, price_cents, categories, tags, etsy_url FROM products WHERE status = 'active' ORDER BY position, id",
  );
  if (!products) return console.log("No Cloudflare keys: the readings on disk stay");
  if (products.length === 0) throw new Error("No active readings in D1; nothing written");
  const ids = new Set(products.map((p) => p.id));
  // all rows of the active readings; a catalogue of a few dozen readings fits one answer
  const texts = (await q<TextRow>("SELECT product_id, lang, name, detail, description FROM product_texts"))!.filter((t) => ids.has(t.product_id));
  const images = (await q<ImageRow>("SELECT product_id, url FROM product_images ORDER BY product_id, position, id"))!.filter((i) => ids.has(i.product_id));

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
    return [{
      id: p.id,
      name: en.name,
      detail: en.detail,
      // the full title as the reading-type rules read it (src/lib/etsy.ts)
      title: en.detail ? `${en.name} - ${en.detail}` : en.name,
      description: en.description,
      url: p.etsy_url ?? "",
      price: { amount: p.price_cents / 100, currency: "USD" },
      categories: JSON.parse(p.categories) as string[],
      tags: JSON.parse(p.tags) as string[],
      images: images.filter((i) => i.product_id === p.id).map((i) => ({ small: smallOf(i.url), full: i.url })),
      favorites: null,
      texts: other,
    }];
  });

  const old = await readFile(OUT, "utf8").then((s) => JSON.parse(s) as { listings?: unknown }, () => null);
  if (old && JSON.stringify(old.listings) === JSON.stringify(listings)) return console.log(`${listings.length} readings, unchanged`);
  await writeFile(OUT, `${JSON.stringify({ source: "wizyclub", syncedAt: new Date().toISOString(), listings }, null, 1)}\n`);
  console.log(`${listings.length} readings written`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
