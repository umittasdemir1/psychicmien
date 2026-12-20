/**
 * Reads the shop's public Etsy data and writes it to src/data/etsy/*.json for the static build.
 *
 * Runs in GitHub Actions every 6 hours (Etsy API Terms: listing content shown no older than 6 hours, other content
 * no older than 24 hours). Uses only the app's API key: every endpoint here is public (no OAuth). The private panel
 * (thedottiefamily.com) owns the shop's OAuth token; this script must never use or refresh it. The one thing it reads
 * from the panel is each reviewer's name (its D1, read only), kept as first name + initial.
 *
 * Requests per run: shop 1 (+1 to look up the id) + active listing ids 1 per 100 + listing details 1 per 100
 * + reviews 1 per 100.
 *
 * Env: ETSY_API_KEYSTRING, ETSY_SHARED_SECRET, optional ETSY_SHOP_ID, optional ETSY_SHOP_NAME (default PsychicMien),
 * CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID for the reviewers' names (without them the names on disk stay).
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
interface RawReview { listing_id?: number | null; transaction_id?: number | null; rating?: number | null; review?: string | null; created_timestamp?: number | null }

/** The panel's D1 (psychicmien-panel), read only, for the reviewers' names (user's choice, 2026-12-20). */
const PANEL_D1 = "ef02c0f3-f1b8-4aec-9a9c-22a1f79d483d";

/** "sarah jane MILLER" → "Sarah M.": the first name and the last name's initial, nothing more ever leaves the panel. */
function shortName(full: string | null | undefined): string | null {
  const words = (full ?? "").normalize("NFC").split(/\s+/).map((w) => w.replace(/[^\p{L}'-]/gu, "")).filter((w) => /\p{L}/u.test(w));
  if (words.length === 0) return null;
  const cap = (w: string) => w.charAt(0).toLocaleUpperCase("en") + w.slice(1).toLocaleLowerCase("en");
  return words.length > 1 ? `${cap(words[0])} ${words[words.length - 1].charAt(0).toLocaleUpperCase("en")}.` : cap(words[0]);
}

/**
 * Each review's buyer name, from the panel's Etsy orders (matched by transaction id), shortened by shortName(). Read
 * through Cloudflare's D1 API with CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID; never the panel's Etsy token. Returns
 * null when it cannot be read, so the names already on disk stay.
 */
async function reviewerNames(txIds: number[]): Promise<Map<number, string> | null> {
  const token = env("CLOUDFLARE_API_TOKEN");
  const account = env("CLOUDFLARE_ACCOUNT_ID");
  if (!token || !account || txIds.length === 0) return null;
  const out = new Map<number, string>();
  try {
    // D1 binds at most 100 parameters a query.
    for (let i = 0; i < txIds.length; i += 90) {
      const ids = txIds.slice(i, i + 90);
      const sql = `SELECT j.value ->> 'transactionId' AS tx, o.buyer_name AS name FROM etsy_orders o, json_each(o.items_json) j
        WHERE CAST(j.value ->> 'transactionId' AS TEXT) IN (${ids.map(() => "?").join(",")})`;
      const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/d1/database/${PANEL_D1}/query`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify({ sql, params: ids.map(String) }),
      });
      const body = (await res.json()) as { success?: boolean; result?: { results?: { tx: string | number; name: string | null }[] }[] };
      if (!res.ok || !body.success) throw new Error(`HTTP ${res.status}`);
      for (const row of body.result?.[0]?.results ?? []) {
        const name = shortName(row.name);
        if (name) out.set(Number(row.tx), name);
      }
    }
    return out;
  } catch (e) {
    console.warn(`Reviewer names not read (${e instanceof Error ? e.message : e}); keeping the ones on disk`);
    return null;
  }
}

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
  const kept = rawReviews
    .filter((r) => typeof r.rating === "number" && r.created_timestamp)
    .sort((a, b) => (b.created_timestamp ?? 0) - (a.created_timestamp ?? 0))
    .slice(0, MAX_REVIEWS);
  const names = await reviewerNames(kept.map((r) => r.transaction_id).filter((id): id is number => typeof id === "number"));
  // When the panel cannot be read, the names already on disk stay (matched by date and text).
  const oldReviews = names ? [] : await readFile(new URL("reviews.json", OUT), "utf8")
    .then((s) => (JSON.parse(s) as { reviews?: { date: string; text: string; name?: string | null }[] }).reviews ?? [], () => []);
  const oldName = new Map(oldReviews.map((r) => [`${r.date}|${r.text}`, r.name ?? null]));
  const reviews = kept.map((r) => {
    const text = decodeEntities(r.review ?? "").trim();
    const date = new Date((r.created_timestamp as number) * 1000).toISOString().slice(0, 10);
    return {
      rating: r.rating as number,
      text,
      date,
      listingId: r.listing_id ?? null,
      name: names ? (r.transaction_id ? names.get(r.transaction_id) ?? null : null) : oldName.get(`${date}|${text}`) ?? null,
    };
  });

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
