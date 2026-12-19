/**
 * Keeps one Whop price record per Etsy reading, for the payment form on the site (docs/WHOP-PLAN.md, stage 2).
 *
 * Whop is only the till: each reading gets a hidden Whop product with one hidden one-time plan ("variant" in Whop's
 * API) whose price is the price the site shows (the Etsy price with SALE.percent taken off). Nothing is listed on
 * Whop's own store. Prices are changed only on Etsy: this runs after the Etsy sync and moves each plan's price to
 * match. Readings that left the Etsy shop have their plan archived. Every plan allows more than one unit per order
 * (allow_multiple_quantity), for the quantity on the reading's page; plans made before that are switched on once.
 * Every price is tax-inclusive (override_tax_type "inclusive"; the user's choice, 2026-12-19): where Whop collects tax,
 * it comes out of the price the site shows, never on top of it; plans made before that are switched once.
 *
 * Writes src/data/whop/plans.json (Etsy listing id → product, plan, price, title) for the site's build, and
 * src/data/whop/promos.json: the active promo codes made in Whop's dashboard, for the checkout page's code field. The
 * codes themselves never reach the site: only a SHA-256 hash of each (lowercase), with its discount, so the page can
 * recognise a code the buyer types and show the new total; Whop itself checks and applies the code at payment.
 * Needs WHOP_API_KEY (an account key with "Sell and manage subscriptions"); the key is never logged.
 *   npm run sync:whop            apply the changes
 *   npm run sync:whop -- --dry   only print what would change
 *   npm run sync:whop -- --only=<Etsy listing id>   create or update that one reading only (a first test)
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { SALE } from "../src/config/site.ts";

const BASE = "https://api.whop.com/api/v1";
const API_VERSION = "2026-12-16-2";
const ACCOUNT_ID = "biz_CPonu9YThst3zL";
const LISTINGS = new URL("../src/data/etsy/listings.json", import.meta.url);
const OUT_DIR = new URL("../src/data/whop/", import.meta.url);
const OUT = new URL("plans.json", OUT_DIR);
const PROMOS_OUT = new URL("promos.json", OUT_DIR);
/** Payment methods: Whop's defaults without crypto (user's choice, 2026-12-18). */
const PAYMENT_METHODS = { enabled: [], disabled: ["crypto", "coinbase"], include_platform_defaults: true };
const DRY = process.argv.includes("--dry");
const ONLY = process.argv.find((a) => a.startsWith("--only="))?.slice("--only=".length);

interface Listing {
  id: number;
  title: string;
  price: { amount: number; currency: string };
}
interface PlanEntry {
  product: string;
  plan: string;
  /** USD, what the buyer pays: the Etsy price with SALE.percent off. */
  price: number;
  title: string;
  /** The plan allows a quantity above 1 (allow_multiple_quantity). */
  multi?: boolean;
  /** The price includes tax (override_tax_type "inclusive"). */
  taxIncluded?: boolean;
}
interface PlansFile {
  account: string;
  /** Etsy listing id → its Whop records. */
  plans: Record<string, PlanEntry>;
}

/** Same as saleAmount() in src/lib/etsy.ts: the price with the site-wide sale taken off, to the cent. */
const saleAmount = (amount: number): number => Math.round(amount * (100 - SALE.percent)) / 100;

/** Same as shortTitle() in src/lib/etsy.ts: the name before " - " / " | ", without "Same Hour"; Whop allows 80 chars. */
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
  const title = shortTitle(l.title);
  const have = old.plans[id];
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
      { account_id: ACCOUNT_ID, title, visibility: "hidden", metadata: { etsy_listing_id: id } },
      `wizyclub-product-${id}`,
    );
    const plan = await whop<{ id: string }>(
      "POST",
      "/variants",
      {
        account_id: ACCOUNT_ID,
        product_id: product.id,
        title,
        billing_type: "one_time",
        initial_price: price,
        currency: "usd",
        visibility: "hidden",
        release_method: "buy_now",
        allow_multiple_quantity: true,
        override_tax_type: "inclusive",
        payment_method_configuration: PAYMENT_METHODS,
        metadata: { etsy_listing_id: id },
      },
      `wizyclub-plan-${id}`,
    );
    plans[id] = { product: product.id, plan: plan.id, price, title, multi: true, taxIncluded: true };
    continue;
  }

  plans[id] = { ...have };
  if (have.price !== price) {
    changes++;
    console.log(`price    ${id}  ${have.price.toFixed(2)} → ${price.toFixed(2)} USD  ${title}`);
    if (!DRY) await whop("PATCH", `/variants/${have.plan}`, { initial_price: price });
    plans[id]!.price = price;
  }
  if (have.title !== title) {
    changes++;
    console.log(`title    ${id}  "${have.title}" → "${title}"`);
    if (!DRY) {
      await whop("PATCH", `/products/${have.product}`, { title });
      await whop("PATCH", `/variants/${have.plan}`, { title });
    }
    plans[id]!.title = title;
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

// Readings no longer in the Etsy shop: archive their plan, so nobody can pay for them.
for (const [id, have] of Object.entries(old.plans)) {
  if (plans[id] || ONLY) continue;
  changes++;
  console.log(`archive  ${id}  ${have.title}`);
  if (!DRY) await whop("PATCH", `/variants/${have.plan}`, { visibility: "archived" });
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
const promos: { hash: string; type: "percent" | "flat"; amount: number; currency: string; product: string | null; expires: string | null; newOnly: boolean }[] = [];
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
