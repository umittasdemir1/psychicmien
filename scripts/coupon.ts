/**
 * Gives Whop promo codes to members ("My coupons" in the menu; until the panel can do it). The code must exist in
 * Whop (Promo codes in the dashboard): its discount, reading and end date are read from Whop and copied to the D1
 * `wizyclub` (table coupons), so the member sees exactly what Whop will apply.
 *
 *   npm run coupon -- give YILBASI ayse@example.com ali@example.com   to these members (by their account email)
 *   npm run coupon -- give YILBASI --all                             to every member, now and later
 *   npm run coupon -- take YILBASI ayse@example.com                  off one member's list
 *   npm run coupon -- take YILBASI --all                             off every list (the coupon is removed)
 *   npm run coupon -- list                                           the coupons and how many members hold each
 *
 * Needs WHOP_API_KEY, CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID (all in .env.local). Writes with
 * `wrangler d1 execute --remote`; add --local to try it on `npm run api:dev`'s database.
 */
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";

const BASE = "https://api.whop.com/api/v1";
const API_VERSION = "2026-12-16-2";
const ACCOUNT_ID = "biz_CPonu9YThst3zL";
const args = process.argv.slice(2).filter((a) => a !== "--local");
const LOCAL = process.argv.includes("--local");
const [cmd, rawCode, ...rest] = args;
const everyone = rest.includes("--all");
const emails = rest.filter((a) => a !== "--all").map((e) => e.trim().toLowerCase());

const q = (v: string | number | null) => (v === null ? "NULL" : typeof v === "number" ? String(v) : `'${v.replaceAll("'", "''")}'`);
function d1<T = Record<string, unknown>>(sql: string): T[] {
  const out = execFileSync("npx", ["wrangler", "d1", "execute", "wizyclub", LOCAL ? "--local" : "--remote", "-c", "api/wrangler.jsonc", "--json", "--command", sql], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
  return (JSON.parse(out) as { results: T[] }[]).flatMap((r) => r.results);
}

interface PromoCode {
  id: string;
  code: string | null;
  promo_type: "percentage" | "flat_amount";
  amount_off: number;
  currency: string;
  status: string;
  expires_at: string | null;
  product: { id: string } | null;
}
async function findPromo(code: string): Promise<PromoCode | null> {
  const key = process.env.WHOP_API_KEY;
  if (!key) throw new Error("WHOP_API_KEY is not set");
  for (let after: string | null = null; ; ) {
    const res = await fetch(`${BASE}/promo_codes?account_id=${ACCOUNT_ID}&first=100${after ? `&after=${encodeURIComponent(after)}` : ""}`, {
      headers: { authorization: `Bearer ${key}`, accept: "application/json", "api-version-date": API_VERSION },
    });
    if (!res.ok) throw new Error(`Whop promo codes: HTTP ${res.status}`);
    const page = (await res.json()) as { data: PromoCode[]; page_info: { has_next_page: boolean; end_cursor: string | null } };
    const hit = page.data.find((p) => p.code?.trim().toUpperCase() === code);
    if (hit) return hit;
    if (!page.page_info.has_next_page || !page.page_info.end_cursor) return null;
    after = page.page_info.end_cursor;
  }
}

/** The Etsy reading a promo code limited to one Whop product belongs to (src/data/whop/plans.json). */
async function listingOf(product: string) {
  const plans = JSON.parse(await readFile(new URL("../src/data/whop/plans.json", import.meta.url), "utf8")) as { plans: Record<string, { product: string }> };
  const hit = Object.entries(plans.plans).find(([, p]) => p.product === product);
  return hit ? Number(hit[0]) : null;
}

const usersBy = (list: string[]) => d1<{ id: string; email: string }>(`SELECT id, email FROM users WHERE email IN (${list.map(q).join(", ")})`);

async function give(code: string) {
  if (!everyone && !emails.length) throw new Error("Name the members' emails, or --all");
  const p = await findPromo(code);
  if (!p) throw new Error(`No promo code ${code} in Whop: make it there first (Promo codes)`);
  if (p.status !== "active") console.warn(`Note: ${code} is ${p.status} in Whop; members will see it, but it will not apply`);
  const listing = p.product ? await listingOf(p.product.id) : null;
  if (p.product && !listing) throw new Error(`${code} is limited to a Whop product that is not one of the site's readings`);
  const type = p.promo_type === "percentage" ? "percent" : "flat";
  // Whop gives a percentage as a fraction (25 % → 0.25)
  const amount = type === "percent" ? Math.round(p.amount_off * 10000) / 100 : p.amount_off;
  const expires = p.expires_at ? Math.floor(Date.parse(p.expires_at) / 1000) : null;
  const now = Math.floor(Date.now() / 1000);
  const sql = [
    `INSERT INTO coupons (code, whop_id, type, amount, currency, listing_id, expires_at, everyone, created_at)
     VALUES (${[code, p.id, type, amount, p.currency?.toLowerCase() ?? null, listing, expires, everyone ? 1 : 0, now].map(q).join(", ")})
     ON CONFLICT (code) DO UPDATE SET whop_id = excluded.whop_id, type = excluded.type, amount = excluded.amount,
       currency = excluded.currency, listing_id = excluded.listing_id, expires_at = excluded.expires_at,
       everyone = MAX(coupons.everyone, excluded.everyone)`,
  ];
  if (emails.length) {
    const users = usersBy(emails);
    const missing = emails.filter((e) => !users.some((u) => u.email === e));
    if (missing.length) console.warn(`No account for: ${missing.join(", ")}`);
    for (const u of users) sql.push(`INSERT OR IGNORE INTO member_coupons (user_id, code, given_at) VALUES (${q(u.id)}, ${q(code)}, ${now})`);
  }
  d1(sql.join(";\n"));
  console.log(`${code}: ${type === "percent" ? `${amount}%` : `${amount} ${p.currency}`} off${listing ? ` (reading ${listing})` : ""}${expires ? `, until ${p.expires_at}` : ""} → ${everyone ? "every member" : `${emails.length} member(s)`}`);
}

function take(code: string) {
  if (everyone) {
    d1(`DELETE FROM member_coupons WHERE code = ${q(code)}; DELETE FROM coupons WHERE code = ${q(code)}`);
    console.log(`${code} removed from every list`);
    return;
  }
  const users = usersBy(emails);
  if (users.length) d1(`DELETE FROM member_coupons WHERE code = ${q(code)} AND user_id IN (${users.map((u) => q(u.id)).join(", ")})`);
  console.log(`${code} taken from ${users.length} member(s)`);
}

function list() {
  const rows = d1(`SELECT c.code, c.type, c.amount, c.currency, c.listing_id, datetime(c.expires_at, 'unixepoch') AS expires, c.everyone,
    (SELECT count(*) FROM member_coupons m WHERE m.code = c.code) AS members, (SELECT count(*) FROM member_coupons m WHERE m.code = c.code AND m.used_at IS NOT NULL) AS used
    FROM coupons c ORDER BY c.created_at DESC`);
  console.table(rows);
}

const code = rawCode?.trim().toUpperCase();
if (cmd === "list") list();
else if (cmd === "give" && code) await give(code);
else if (cmd === "take" && code) take(code);
else {
  console.log("Usage: npm run coupon -- give|take CODE email... | --all   ·   npm run coupon -- list   (add --local for the local database)");
  process.exitCode = 1;
}
