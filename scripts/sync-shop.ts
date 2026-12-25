/**
 * The shop-wide sale and the readings' own, from WizyClub's database (table `sales`, set in the panel: WizyClub → İndirimler ve kuponlar)
 * into src/data/shop/sale.json, which the site (SALE in src/config/site.ts) and the Whop prices (sync-whop.ts, run
 * right after this in the same job) both read. The sale in force is decided here, once: the site never looks at the
 * clock for it, so the price shown and the price Whop charges always come from the same run.
 * The memberships' monthly prices (D1 `tier_prices`) go to src/data/shop/tiers.json in the same way.
 * Without CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID the file on disk stays.
 */
import { readFile, writeFile } from "node:fs/promises";
import { D1, d1Query } from "./lib/d1.ts";

const OUT = new URL("../src/data/shop/sale.json", import.meta.url);
const now = Math.floor(Date.now() / 1000);

/** Unix seconds → the moment just after the sale's last second, in Türkiye time ("2026-12-31T15:00:00+03:00"). */
const trEnd = (s: number) => `${new Date((s + 1 + 3 * 3600) * 1000).toISOString().slice(0, 19)}+03:00`;

const rows = await d1Query<{ id: number; type: "percent" | "flat"; amount: number; ends_at: number | null; product_id: number | null; amounts: string | null }>(
  D1.wizyclub,
  `SELECT id, type, amount, ends_at, product_id, amounts FROM sales
   WHERE stopped_at IS NULL AND starts_at <= ?1 AND (ends_at IS NULL OR ends_at >= ?1)
   ORDER BY starts_at DESC, id DESC`,
  [now],
).catch((e: unknown) => {
  // the job goes on with the sale on disk: Whop's prices are made from the same file, so they still agree
  console.warn(`Sale not read (${e instanceof Error ? e.message : e}); the sale on disk stays`);
  return null;
});
if (!rows) {
  console.log("The sale on disk stays");
} else {
  // type: a percent, or an amount off each reading, in US dollars and in `amounts` the other currencies (SALE in src/config/site.ts)
  const entry = (s: (typeof rows)[number]) => ({ id: s.id, type: s.type, amount: s.amount, ...(s.type === "flat" && s.amounts ? { amounts: JSON.parse(s.amounts) as Record<string, number> } : {}), until: s.ends_at ? trEnd(s.ends_at) : null });
  const shop = rows.find((r) => r.product_id === null);
  // the readings' own sales, by the reading's code; the newest when there should be two
  const own = [...new Set(rows.flatMap((r) => r.product_id ?? []))].sort((a, b) => a - b).map((id) => [id, entry(rows.find((r) => r.product_id === id)!)]);
  const sale = { ...(shop ? entry(shop) : { id: null, type: "percent", amount: 0, until: null }), readings: Object.fromEntries(own) };
  const json = `${JSON.stringify(sale, null, 2)}\n`;
  const what = sale.amount ? (sale.type === "flat" ? `$${sale.amount} off` : `${sale.amount}% off`) : "none";
  if (own.length) console.log(`Readings with a sale of their own: ${own.map(([id]) => id).join(", ")}`);
  if ((await readFile(OUT, "utf8").catch(() => "")) === json) console.log(`Sale unchanged (${what})`);
  else {
    await writeFile(OUT, json);
    console.log(`Sale: ${sale.amount ? `${what} until ${sale.until ?? "stopped"}` : "none"}`);
  }
}

const TIERS_OUT = new URL("../src/data/shop/tiers.json", import.meta.url);
const tiers = await d1Query<{ tier: string; prices: string }>(D1.wizyclub, "SELECT tier, prices FROM tier_prices", []).catch((e: unknown) => {
  console.warn(`Membership prices not read (${e instanceof Error ? e.message : e}); those on disk stay`);
  return null;
});
const priceOf = (tier: string) => JSON.parse(tiers?.find((t) => t.tier === tier)?.prices ?? "{}") as Record<string, number>;
if (tiers && priceOf("plus").USD && priceOf("premium").USD) {
  const json = `${JSON.stringify({ plus: priceOf("plus"), premium: priceOf("premium") }, null, 2)}\n`;
  if ((await readFile(TIERS_OUT, "utf8").catch(() => "")) !== json) {
    await writeFile(TIERS_OUT, json);
    console.log("Membership prices written");
  }
}
