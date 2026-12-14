/**
 * Reads the shop's public Etsy data and writes it to src/data/etsy/*.json for the static build.
 *
 * Runs in GitHub Actions every 6 hours (Etsy API Terms: listing content shown no older than 6 hours, other content
 * no older than 24 hours). Uses only the app's API key: every endpoint here is public (no OAuth). The private panel
 * (thedottiefamily.com) owns the shop's OAuth token; this script must never use or refresh it.
 *
 * Requests per run: shop 1 (+1 to look up the id) + active listing ids 1 per 100 + listing details 1 per 100
 * + reviews 1 per 100.
 *
 * Env: ETSY_API_KEYSTRING, ETSY_SHARED_SECRET, optional ETSY_SHOP_ID, optional ETSY_SHOP_NAME (default PsychicMien).
 * Files are rewritten only when their content changed, so an unchanged shop makes no commit.
 */
import { readFile, writeFile } from "node:fs/promises";
import { decodeEntities, etsyGet, type EtsyPage } from "./lib/etsy-api.ts";

const OUT = new URL("../src/data/etsy/", import.meta.url);
const PAGE = 100;
const MAX_PAGES = 10;
const MAX_REVIEWS = 300;

interface RawMoney { amount?: number; divisor?: number; currency_code?: string }
interface RawImage { rank?: number; url_570xN?: string; url_fullxfull?: string }
interface RawListing {
  listing_id?: number; title?: string; description?: string; url?: string; price?: RawMoney;
  tags?: string[]; num_favorers?: number; images?: RawImage[];
}
interface RawShop {
  shop_id?: number; shop_name?: string; url?: string; announcement?: string | null;
  icon_url_fullxfull?: string | null; image_url_760x100?: string | null;
  review_count?: number | null; review_average?: number | null; transaction_sold_count?: number | null;
}
interface RawReview { listing_id?: number | null; rating?: number | null; review?: string | null; created_timestamp?: number | null }

const env = (k: string) => process.env[k]?.trim() || undefined;

async function findShopId(name: string): Promise<number> {
  const page = await etsyGet<EtsyPage<RawShop>>("/shops", { shop_name: name, limit: 25 });
  const hit = page.results.find((s) => s.shop_name?.toLowerCase() === name.toLowerCase());
  if (!hit?.shop_id) throw new Error(`Shop "${name}" not found`);
  console.log(`Shop id ${hit.shop_id} (set ETSY_SHOP_ID to skip this lookup)`);
  return hit.shop_id;
}

async function pages<T>(path: string, query: Record<string, string | number> = {}): Promise<T[]> {
  const out: T[] = [];
  for (let p = 0; p < MAX_PAGES; p++) {
    const page = await etsyGet<EtsyPage<T>>(path, { ...query, limit: PAGE, offset: p * PAGE });
    out.push(...page.results);
    if (page.results.length < PAGE || out.length >= page.count) break;
  }
  return out;
}

const money = (m?: RawMoney) => ({
  amount: m?.amount !== undefined && m.divisor ? m.amount / m.divisor : 0,
  currency: m?.currency_code ?? "USD",
});

/** Writes `data` with a fresh syncedAt only when the rest of it differs from the file on disk. */
async function save(name: string, data: Record<string, unknown>): Promise<boolean> {
  const file = new URL(name, OUT);
  const old = await readFile(file, "utf8").then((s) => JSON.parse(s) as Record<string, unknown>, () => null);
  const strip = (o: Record<string, unknown> | null) => (o ? JSON.stringify({ ...o, syncedAt: null }) : "");
  const next = { source: "etsy-api", syncedAt: new Date().toISOString(), ...data };
  if (strip(old) === strip(next)) return false;
  await writeFile(file, JSON.stringify(next, null, 1) + "\n");
  return true;
}

async function main() {
  const shopId = Number(env("ETSY_SHOP_ID")) || (await findShopId(env("ETSY_SHOP_NAME") ?? "PsychicMien"));

  const s = await etsyGet<RawShop>(`/shops/${shopId}`);
  const shop = {
    id: s.shop_id ?? shopId,
    name: s.shop_name ?? "",
    url: s.url ?? "",
    iconUrl: s.icon_url_fullxfull ?? null,
    bannerUrl: s.image_url_760x100 ?? null,
    announcement: s.announcement ? decodeEntities(s.announcement) : null,
    reviewCount: s.review_count ?? null,
    reviewAverage: s.review_average ?? null,
    salesCount: s.transaction_sold_count ?? null,
  };

  const active = await pages<RawListing>(`/shops/${shopId}/listings/active`);
  const ids = active.map((l) => l.listing_id).filter((id): id is number => typeof id === "number");
  const detailed = new Map<number, RawListing>();
  for (let i = 0; i < ids.length; i += PAGE) {
    const batch = await etsyGet<EtsyPage<RawListing>>("/listings/batch", { listing_ids: ids.slice(i, i + PAGE).join(","), includes: "Images" });
    for (const l of batch.results) if (l.listing_id) detailed.set(l.listing_id, l);
  }
  const listings = ids.flatMap((id) => {
    const l = detailed.get(id);
    if (!l?.title || !l.url) return [];
    const images = [...(l.images ?? [])]
      .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
      .filter((im) => im.url_570xN && im.url_fullxfull)
      .map((im) => ({ small: im.url_570xN, full: im.url_fullxfull }));
    return [{
      id,
      title: decodeEntities(l.title),
      description: decodeEntities(l.description ?? ""),
      url: l.url,
      price: money(l.price),
      tags: l.tags ?? [],
      images,
      favorites: l.num_favorers ?? null,
    }];
  });
  // An empty or cut-off answer must never replace a working catalog.
  if (listings.length === 0 || listings.length < ids.length * 0.9) throw new Error(`Only ${listings.length} of ${ids.length} listings resolved; nothing written`);

  const rawReviews = await pages<RawReview>(`/shops/${shopId}/reviews`);
  const reviews = rawReviews
    .filter((r) => typeof r.rating === "number" && r.created_timestamp)
    .sort((a, b) => (b.created_timestamp ?? 0) - (a.created_timestamp ?? 0))
    .slice(0, MAX_REVIEWS)
    .map((r) => ({
      rating: r.rating as number,
      text: decodeEntities(r.review ?? "").trim(),
      date: new Date((r.created_timestamp as number) * 1000).toISOString().slice(0, 10),
      listingId: r.listing_id ?? null,
    }));

  const changed = [
    (await save("shop.json", shop)) && "shop",
    (await save("listings.json", { listings })) && "listings",
    (await save("reviews.json", { reviews })) && "reviews",
  ].filter(Boolean);
  console.log(`${listings.length} listings, ${reviews.length} reviews; changed: ${changed.join(", ") || "nothing"}`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
