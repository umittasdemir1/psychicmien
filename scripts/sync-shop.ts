/**
 * The shop-wide sale, from WizyClub's database (table `sales`, set in the panel: WizyClub → İndirimler ve kuponlar)
 * into src/data/shop/sale.json, which the site (SALE in src/config/site.ts) and the Whop prices (sync-whop.ts, run
 * right after this in the same job) both read. The sale in force is decided here, once: the site never looks at the
 * clock for it, so the price shown and the price Whop charges always come from the same run.
 * Without CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID the file on disk stays.
 */
import { readFile, writeFile } from "node:fs/promises";
import { D1, d1Query } from "./lib/d1.ts";

const OUT = new URL("../src/data/shop/sale.json", import.meta.url);
const now = Math.floor(Date.now() / 1000);

/** Unix seconds → the moment just after the sale's last second, in Türkiye time ("2026-12-31T15:00:00+03:00"). */
const trEnd = (s: number) => `${new Date((s + 1 + 3 * 3600) * 1000).toISOString().slice(0, 19)}+03:00`;

const rows = await d1Query<{ id: number; type: "percent" | "flat"; amount: number; ends_at: number | null }>(
  D1.wizyclub,
  `SELECT id, type, amount, ends_at FROM sales
   WHERE stopped_at IS NULL AND starts_at <= ?1 AND (ends_at IS NULL OR ends_at >= ?1)
   ORDER BY starts_at DESC LIMIT 1`,
  [now],
).catch((e: unknown) => {
  // the job goes on with the sale on disk: Whop's prices are made from the same file, so they still agree
  console.warn(`Sale not read (${e instanceof Error ? e.message : e}); the sale on disk stays`);
  return null;
});
if (!rows) {
  console.log("The sale on disk stays");
} else {
  const s = rows[0];
  // type: a percent, or US dollars off each reading (SALE in src/config/site.ts)
  const sale = s ? { id: s.id, type: s.type, amount: s.amount, until: s.ends_at ? trEnd(s.ends_at) : null } : { id: null, type: "percent", amount: 0, until: null };
  const json = `${JSON.stringify(sale, null, 2)}\n`;
  const what = sale.amount ? (sale.type === "flat" ? `$${sale.amount} off` : `${sale.amount}% off`) : "none";
  if ((await readFile(OUT, "utf8").catch(() => "")) === json) console.log(`Sale unchanged (${what})`);
  else {
    await writeFile(OUT, json);
    console.log(`Sale: ${sale.amount ? `${what} until ${sale.until ?? "stopped"}` : "none"}`);
  }
}
