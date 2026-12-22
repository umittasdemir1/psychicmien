/**
 * Keeps one Whop price record per reading, for the payment form on the site (docs/WHOP-PLAN.md, stage 2).
 *
 * Whop is only the till: each reading gets a hidden Whop product with one hidden one-time plan ("variant" in Whop's
 * API) whose price is the price the site shows (the reading's price with the site-wide sale taken off), and a second
 * one at the full price (fullPlan), paid instead when a coupon is taken off the full price rather than on top of the sale
 * (coupons.stack = 0, set in the panel; the checkout page chooses). Nothing is listed on
 * Whop's own store. Prices are changed only in the panel (WizyClub mode → Ürünler): this runs after
 * scripts/sync-products.ts and moves each plan's price to match. Readings no longer active have their plan archived. Every plan allows more than one unit per order
 * (allow_multiple_quantity), for the quantity on the reading's page; plans made before that are switched on once.
 * Every price is tax-inclusive (override_tax_type "inclusive"; the user's choice, 2026-12-19): where Whop collects tax,
 * it comes out of the price the site shows, never on top of it; plans made before that are switched once.
 *
 * Whop's product and plans of a reading carry its code and SKU in their metadata ({ product_id, sku }); those from
 * before the codes (2026-12-22) carried etsy_listing_id and are moved once, keeping the same Whop records.
 *
 * Writes src/data/whop/plans.json (reading code → product, plan, price, title) for the site's build, and
 * src/data/whop/promos.json: the active promo codes made in Whop's dashboard, for the checkout page's code field. The
 * codes themselves never reach the site: only a SHA-256 hash of each (lowercase), with its discount, so the page can
 * recognise a code the buyer types and show the new total; Whop itself checks and applies the code at payment.
 * Needs WHOP_API_KEY (an account key with "Sell and manage subscriptions"); the key is never logged.
 *   npm run sync:whop            apply the changes
 *   npm run sync:whop -- --dry   only print what would change
 *   npm run sync:whop -- --only=<reading code>   create or update that one reading only (a first test)
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { saleCut } from "../src/config/site.ts";
import { D1, d1Query } from "./lib/d1.ts";

const BASE = "https://api.whop.com/api/v1";
const API_VERSION = "2026-12-16-2";
const ACCOUNT_ID = "biz_CPonu9YThst3zL";
const LISTINGS = new URL("../src/data/shop/products.json", import.meta.url);
const OUT_DIR = new URL("../src/data/whop/", import.meta.url);
const OUT = new URL("plans.json", OUT_DIR);
const PROMOS_OUT = new URL("promos.json", OUT_DIR);
/** Payment methods: Whop's defaults without crypto (user's choice, 2026-12-18). */
const PAYMENTS_OFF_CRYPTO = { enabled: [], disabled: ["crypto", "coinbase"], include_platform_defaults: true };
const DRY = process.argv.includes("--dry");
const ONLY = process.argv.find((a) => a.startsWith("--only="))?.slice("--only=".length);

interface Listing {
  id: number;
  sku: string;
  /** Ids it had before its code: its Whop records may still be filed under one of them in plans.json. */
  oldIds?: number[];
  name?: string;
  title: string;
  price: { amount: number; currency: string };
}
interface PlanEntry {
  product: string;
  plan: string;
  /** USD, what the buyer pays: the reading's price with the site-wide sale off. */
  price: number;
  title: string;
  /** The plan allows a quantity above 1 (allow_multiple_quantity). */
  multi?: boolean;
  /** The price includes tax (override_tax_type "inclusive"). */
  taxIncluded?: boolean;
  /** The same reading at the full price, for coupons taken off the full price. */
  fullPlan?: string;
  fullPrice?: number;
  /** The SKU the Whop records carry in their metadata; missing = still the Etsy listing id. */
  sku?: string;
}
interface PlansFile {
  account: string;
  /** Reading code (products.id, e.g. 110008) → its Whop records. */
  plans: Record<string, PlanEntry>;
}

/** The price with the site-wide sale taken off, to the cent: saleCut() in src/config/site.ts, as the site shows it. */
const saleAmount = saleCut;

/** The old title split, for a products file from before the reading names (Whop allows 80 chars). */
function shortTitle(title: string): string {
  const head = title.split(/\s+[-|–]\s+/)[0]!.trim();
  return (head.replace(/\bsame hour\s*/gi, "").trim() || head).slice(0, 80);
}

function apiKey(): string {
  const key = process.env.WHOP_API_KEY?.trim();
  if (!key) throw new Error("WHOP_API_KEY must be set");
  return key;
}

async function whop<T>(method: string, path: string, body?: unknown, idempotencyKey?: string): Promise<T> {
  const headers: Record<string, string> = {
    authorization: `Bearer ${apiKey()}`,
    accept: "application/json",
    "api-version-date": API_VERSION,
  };
  if (body !== undefined) headers["content-type"] = "application/json";
  if (idempotencyKey) headers["idempotency-key"] = idempotencyKey;
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    if (res.ok) return (await res.json()) as T;
    if ((res.status === 429 || res.status >= 500) && attempt < 3) {
      await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt));
      continue;
    }
    throw new Error(`Whop ${method} ${path}: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
  }
}

/** What Whop keeps of the reading on its product and plans: its code and SKU. */
type Meta = { product_id: string; sku: string };

/** A hidden one-time plan of `product` at `price` (more than one per order, tax included, no crypto). */
const newPlan = (product: string, meta: Meta, title: string, price: number, key: string) =>
  whop<{ id: string }>(
    "POST",
    "/variants",
    {
      account_id: ACCOUNT_ID,
      product_id: product,
      title,
      billing_type: "one_time",
      initial_price: price,
      currency: "usd",
      visibility: "hidden",
      release_method: "buy_now",
      allow_multiple_quantity: true,
      override_tax_type: "inclusive",
      payment_method_configuration: PAYMENTS_OFF_CRYPTO,
      metadata: meta,
    },
    key,
  );

// Check the key on every run, even when no price changed, so a broken key shows up at once and not at the next price change.
await whop("GET", `/variants?account_id=${ACCOUNT_ID}&first=1`);
console.log("Whop key works");

const listings = (JSON.parse(await readFile(LISTINGS, "utf8")) as { listings: Listing[] }).listings;
const old: PlansFile = await readFile(OUT, "utf8")
  .then((s) => JSON.parse(s) as PlansFile)
  .catch(() => ({ account: ACCOUNT_ID, plans: {} }));
const plans: Record<string, PlanEntry> = {};
let changes = 0;

for (const l of listings) {
  if (l.price.currency !== "USD") throw new Error(`Listing ${l.id}: price in ${l.price.currency}, expected USD`);
  const id = String(l.id);
  const price = saleAmount(l.price.amount);
  const title = (l.name ?? shortTitle(l.title)).slice(0, 80);
  const meta: Meta = { product_id: id, sku: l.sku };
  const have = old.plans[id] ?? (l.oldIds ?? []).map((o) => old.plans[String(o)]).find(Boolean);
  if (ONLY && id !== ONLY) {
    if (have) plans[id] = have;
    continue;
  }

  if (!have) {
    changes++;
    console.log(`new      ${id}  ${price.toFixed(2)} USD  ${title}`);
    if (DRY) continue;
    // Idempotency keys: a run that died after creating but before saving plans.json gets the same records back.
    const product = await whop<{ id: string }>(
      "POST",
      "/products",
      { account_id: ACCOUNT_ID, title, visibility: "hidden", metadata: meta },
      `wizyclub-product-${id}`,
    );
    const plan = await newPlan(product.id, meta, title, price, `wizyclub-plan-${id}`);
    const full = await newPlan(product.id, meta, title, l.price.amount, `wizyclub-plan-full-${id}`);
    plans[id] = { product: product.id, plan: plan.id, price, title, multi: true, taxIncluded: true, fullPlan: full.id, fullPrice: l.price.amount, sku: l.sku };
    continue;
  }

  plans[id] = { ...have };
  if (have.price !== price) {
    changes++;
    console.log(`price    ${id}  ${have.price.toFixed(2)} → ${price.toFixed(2)} USD  ${title}`);
    if (!DRY) await whop("PATCH", `/variants/${have.plan}`, { initial_price: price });
    plans[id]!.price = price;
  }
  // the full-price plan: made once for readings from before it, then kept at the full price
  if (!have.fullPlan) {
    changes++;
    console.log(`full     ${id}  ${l.price.amount.toFixed(2)} USD  ${title}`);
    if (!DRY) plans[id]!.fullPlan = (await newPlan(have.product, meta, title, l.price.amount, `wizyclub-plan-full-${id}`)).id;
    plans[id]!.fullPrice = l.price.amount;
  } else if (have.fullPrice !== l.price.amount) {
    changes++;
    console.log(`full     ${id}  ${(have.fullPrice ?? 0).toFixed(2)} → ${l.price.amount.toFixed(2)} USD  ${title}`);
    if (!DRY) await whop("PATCH", `/variants/${have.fullPlan}`, { initial_price: l.price.amount });
    plans[id]!.fullPrice = l.price.amount;
  }
  if (have.title !== title) {
    changes++;
    console.log(`title    ${id}  "${have.title}" → "${title}"`);
    if (!DRY) {
      await whop("PATCH", `/products/${have.product}`, { title });
      await whop("PATCH", `/variants/${have.plan}`, { title });
      if (plans[id]!.fullPlan) await whop("PATCH", `/variants/${plans[id]!.fullPlan}`, { title });
    }
    plans[id]!.title = title;
  }
  // the code and SKU in Whop's metadata, in place of the Etsy listing id (once per reading, and after a SKU change)
  if (have.sku !== l.sku) {
    changes++;
    console.log(`sku      ${id}  ${have.sku ?? "Etsy id"} → ${l.sku}  ${title}`);
    if (!DRY) {
      await whop("PATCH", `/products/${have.product}`, { metadata: meta });
      await whop("PATCH", `/variants/${have.plan}`, { metadata: meta });
      if (plans[id]!.fullPlan) await whop("PATCH", `/variants/${plans[id]!.fullPlan}`, { metadata: meta });
    }
    plans[id]!.sku = l.sku;
  }
  if (!have.multi) {
    changes++;
    console.log(`quantity ${id}  more than one per order  ${title}`);
    if (!DRY) await whop("PATCH", `/variants/${have.plan}`, { allow_multiple_quantity: true });
    plans[id]!.multi = true;
  }
  if (!have.taxIncluded) {
    changes++;
    console.log(`tax      ${id}  price includes tax  ${title}`);
    if (!DRY) await whop("PATCH", `/variants/${have.plan}`, { override_tax_type: "inclusive" });
    plans[id]!.taxIncluded = true;
  }
}

// Readings no longer active: archive their plan, so nobody can pay for them.
const moved = new Set(listings.flatMap((l) => (l.oldIds ?? []).map(String)));
for (const [id, have] of Object.entries(old.plans)) {
  if (plans[id] || moved.has(id) || ONLY) continue;
  changes++;
  console.log(`archive  ${id}  ${have.title}`);
  if (!DRY) {
    await whop("PATCH", `/variants/${have.plan}`, { visibility: "archived" });
    if (have.fullPlan) await whop("PATCH", `/variants/${have.fullPlan}`, { visibility: "archived" });
  }
}

if (DRY) {
  console.log(`${changes} change(s); dry run, nothing sent`);
} else {
  const sorted = Object.fromEntries(Object.entries(plans).sort(([a], [b]) => a.localeCompare(b)));
  const json = `${JSON.stringify({ account: ACCOUNT_ID, plans: sorted }, null, 2)}\n`;
  await mkdir(OUT_DIR, { recursive: true });
  if ((await readFile(OUT, "utf8").catch(() => "")) === json) console.log("Whop plans unchanged");
  else {
    await writeFile(OUT, json);
    console.log(`Whop plans written: ${Object.keys(sorted).length} readings, ${changes} change(s)`);
  }
}

// Promo codes: the active ones that can still be used, as hashes (see the top of this file).
interface PromoCode {
  id: string;
  code: string | null;
  promo_type: "percentage" | "flat_amount";
  amount_off: number;
  currency: string;
  status: string;
  expires_at: string | null;
  stock: number;
  unlimited_stock: boolean;
  uses: number;
  new_users_only: boolean;
  product: { id: string } | null;
}
const promos: { hash: string; type: "percent" | "flat"; amount: number; currency: string; product: string | null; expires: string | null; newOnly: boolean; full?: true }[] = [];
// Codes made in the panel to be taken off the full price (coupons.stack = 0 in WizyClub's D1). Without the database
// every code counts as on top of the sale, as Whop applies it to the plan the form is opened with.
// Known by Whop's promo id (each code's own serial, migration 0014): an ended code's name may be made again.
const fullCodes = new Set(
  ((await d1Query<{ whop_id: string }>(D1.wizyclub, "SELECT whop_id FROM coupons WHERE stack = 0", []).catch((e: unknown) => {
    console.warn(`Coupon kinds not read (${e instanceof Error ? e.message : e})`);
    return null;
  })) ?? []).map((r) => r.whop_id),
);
for (let after: string | null = null; ; ) {
  const page: { data: PromoCode[]; page_info: { has_next_page: boolean; end_cursor: string | null } } = await whop(
    "GET",
    `/promo_codes?account_id=${ACCOUNT_ID}&status=active&first=100${after ? `&after=${encodeURIComponent(after)}` : ""}`,
  );
  for (const p of page.data) {
    if (!p.code || p.status !== "active") continue;
    if (!p.unlimited_stock && p.uses >= p.stock) continue;
    if (p.expires_at && Date.parse(p.expires_at) <= Date.now()) continue;
    promos.push({
      hash: createHash("sha256").update(p.code.trim().toLowerCase()).digest("hex"),
      // Whop gives a percentage as a fraction (25 % → 0.25).
      type: p.promo_type === "percentage" ? "percent" : "flat",
      amount: p.promo_type === "percentage" ? Math.round(p.amount_off * 10000) / 100 : p.amount_off,
      currency: p.currency,
      product: p.product?.id ?? null,
      expires: p.expires_at,
      newOnly: p.new_users_only,
      ...(fullCodes.has(p.id) ? { full: true as const } : {}),
    });
  }
  if (!page.page_info.has_next_page || !page.page_info.end_cursor) break;
  after = page.page_info.end_cursor;
}
promos.sort((a, b) => a.hash.localeCompare(b.hash));
const promosJson = `${JSON.stringify({ promos }, null, 2)}\n`;
if (DRY) console.log(`${promos.length} active promo code(s); dry run, nothing written`);
else if ((await readFile(PROMOS_OUT, "utf8").catch(() => "")) === promosJson) console.log("Whop promo codes unchanged");
else {
  await mkdir(OUT_DIR, { recursive: true });
  await writeFile(PROMOS_OUT, promosJson);
  console.log(`Whop promo codes written: ${promos.length}`);
}
