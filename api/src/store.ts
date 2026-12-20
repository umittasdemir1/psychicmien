/**
 * A member's own things, kept only here (the browser holds no copy): favourites and the watchlist, the cart, the orders
 * paid on the site (written by webhook.ts) and the coupons given to them (scripts/coupon.ts).
 *
 *   GET  /me           (account.ts) who is signed in, with everything below: one request when a page opens
 *   GET  /store        everything at once again (after a change that failed)
 *   POST /store/merge  at sign-in: what this browser held as a guest (lists, cart) is added to the account
 *   PUT|DELETE /items/{fav|watch}/{listing id}   one reading on or off a list
 *   PUT  /cart         the cart as it is now (the page sends all of it, at most 4 lines)
 */
import { signedIn } from "./auth.ts";
import { fail, json, sha256, type Ctx } from "./http.ts";

const now = () => Math.floor(Date.now() / 1000);

// ---------- favourites and the watchlist ----------
const KINDS = ["fav", "watch"] as const;
type Kind = (typeof KINDS)[number];
const MAX_ITEMS = 200;
const listingId = (v: unknown) => (typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : null);
const price = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 && v < 100000 ? Math.round(v * 100) / 100 : null);

type Item = { id: number; usd: number | null };
type ItemRow = { kind: Kind; listing_id: number; usd: number | null };
const itemsQuery = (c: Ctx, userId: string) =>
  c.env.DB.prepare("SELECT kind, listing_id, usd FROM member_items WHERE user_id = ? ORDER BY added_at DESC, rowid DESC").bind(userId);
function itemsFrom(rows: ItemRow[]) {
  const out: Record<Kind, Item[]> = { fav: [], watch: [] };
  for (const r of rows) out[r.kind]?.push({ id: r.listing_id, usd: r.usd });
  return out;
}
const itemsOf = async (c: Ctx, userId: string) => itemsFrom((await itemsQuery(c, userId).all<ItemRow>()).results);

const addItem = (c: Ctx, userId: string, kind: Kind, id: number, usd: number | null, at: number) =>
  c.env.DB.prepare(`INSERT INTO member_items (user_id, kind, listing_id, added_at, usd) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (user_id, kind, listing_id) DO UPDATE SET usd = COALESCE(member_items.usd, excluded.usd)`).bind(userId, kind, id, at, usd);

/** The list and reading of `/items/{kind}/{listing id}`, or null. */
function itemPath(c: Ctx) {
  const m = c.url.pathname.match(/^\/items\/(fav|watch)\/(\d{1,15})\/?$/);
  const id = m ? listingId(Number(m[2])) : null;
  return m && id ? { kind: m[1] as Kind, id } : null;
}

/** PUT /items/{kind}/{listing id} { usd }: the reading on the list. DELETE: off it. Both answer with the two lists. */
export const putItem = signedIn(async (c, u, b) => {
  const at = itemPath(c);
  if (!at) return fail("BAD_REQUEST", "Request refused.", 400);
  const { kind, id } = at;
  const n = await c.env.DB.prepare("SELECT count(*) AS n FROM member_items WHERE user_id = ? AND kind = ?").bind(u.id, kind).first<{ n: number }>();
  if ((n?.n ?? 0) >= MAX_ITEMS) return fail("TOO_MANY", "This list is full.", 400);
  await addItem(c, u.id, kind, id, price(b.usd), now()).run();
  return json(await itemsOf(c, u.id));
});
export const deleteItem = signedIn(async (c, u) => {
  const at = itemPath(c);
  if (!at) return fail("BAD_REQUEST", "Request refused.", 400);
  await c.env.DB.prepare("DELETE FROM member_items WHERE user_id = ? AND kind = ? AND listing_id = ?").bind(u.id, at.kind, at.id).run();
  return json(await itemsOf(c, u.id));
});

// ---------- the cart ----------
const MAX_LINES = 4;
const MAX_QTY = 20;
type Line = { k: string; id: number; qty: number; a: Record<string, string> };

/** A line as the page sends it, checked: its key, reading, quantity and answers (short strings under short names). */
function cleanLine(v: unknown): Line | null {
  if (!v || typeof v !== "object") return null;
  const l = v as Record<string, unknown>;
  const id = listingId(l.id);
  if (typeof l.k !== "string" || !/^[a-z0-9]{4,32}$/.test(l.k) || !id) return null;
  const qty = typeof l.qty === "number" && Number.isInteger(l.qty) ? Math.min(MAX_QTY, Math.max(1, l.qty)) : 1;
  const a: Record<string, string> = {};
  if (l.a && typeof l.a === "object" && !Array.isArray(l.a)) {
    for (const [key, value] of Object.entries(l.a).slice(0, 12)) {
      if (/^[a-z][a-z0-9_]{0,23}$/i.test(key) && typeof value === "string" && value) a[key] = value.slice(0, 4000);
    }
  }
  return { k: l.k, id, qty, a };
}
const cleanLines = (v: unknown) => {
  const seen = new Set<string>();
  return (Array.isArray(v) ? v : []).map(cleanLine).filter((l): l is Line => !!l && !seen.has(l.k) && !!seen.add(l.k));
};

type CartRow = { line_key: string; listing_id: number; qty: number; answers: string };
const cartQuery = (c: Ctx, userId: string) =>
  c.env.DB.prepare("SELECT line_key, listing_id, qty, answers FROM cart_lines WHERE user_id = ? ORDER BY pos").bind(userId);
const cartFrom = (rows: CartRow[]): Line[] => rows.map((r) => ({ k: r.line_key, id: r.listing_id, qty: r.qty, a: JSON.parse(r.answers || "{}") }));
const cartOf = async (c: Ctx, userId: string) => cartFrom((await cartQuery(c, userId).all<CartRow>()).results);

const writeCart = (c: Ctx, userId: string, lines: Line[]) => [
  c.env.DB.prepare("DELETE FROM cart_lines WHERE user_id = ?").bind(userId),
  ...lines.map((l, pos) => c.env.DB.prepare("INSERT INTO cart_lines (user_id, line_key, listing_id, qty, answers, pos) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(userId, l.k, l.id, l.qty, JSON.stringify(l.a), pos)),
];

/** The cart as it is now: the page sends every line (at most 4); the account keeps exactly these. */
export const setCart = signedIn(async (c, u, b) => {
  const lines = cleanLines(b.lines);
  if (lines.length > MAX_LINES) return fail("CART_FULL", "The cart is full.", 400);
  await c.env.DB.batch(writeCart(c, u.id, lines));
  return json({ cart: lines });
});

const sameAnswers = (a: Line["a"], b: Line["a"]) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());

// ---------- orders ----------
type Order = { id: string; status: string; currency: string; total: number; refunded: number; lines: { id: number; qty: number }[]; at: number };
type OrderRow = { id: string; status: string; currency: string; total: number; refunded: number; lines: string; paid_at: number };
const ordersQuery = (c: Ctx, userId: string) =>
  c.env.DB.prepare("SELECT id, status, currency, total, refunded, lines, paid_at FROM orders WHERE user_id = ? ORDER BY paid_at DESC LIMIT 100").bind(userId);
const ordersFrom = (rows: OrderRow[]): Order[] =>
  rows.map((r) => ({ id: r.id, status: r.status, currency: r.currency, total: r.total, refunded: r.refunded, lines: JSON.parse(r.lines), at: r.paid_at }));

// ---------- coupons ----------
type Coupon = { code: string; type: string; amount: number; currency: string | null; listing: number | null; expires: number | null; used: number | null };
type CouponRow = { code: string; type: string; amount: number; currency: string | null; listing_id: number | null; expires_at: number | null; used_at: number | null };
const couponsQuery = (c: Ctx, userId: string) =>
  c.env.DB.prepare(`SELECT c.code, c.type, c.amount, c.currency, c.listing_id, c.expires_at, mc.used_at, COALESCE(mc.given_at, c.created_at) AS given
    FROM coupons c LEFT JOIN member_coupons mc ON mc.code = c.code AND mc.user_id = ?1
    WHERE c.everyone = 1 OR mc.user_id IS NOT NULL ORDER BY given DESC`).bind(userId);
const couponsFrom = (rows: CouponRow[]): Coupon[] =>
  rows.map((r) => ({ code: r.code, type: r.type, amount: r.amount, currency: r.currency, listing: r.listing_id, expires: r.expires_at, used: r.used_at }));

// ---------- the member's tag on a payment ----------
/** Sent by the checkout page in the payment's metadata, so the webhook knows whose order it is. Signed, so nobody can
 * put an order into someone else's account. */
export const orderTag = async (c: Ctx, userId: string) => `${userId}.${(await sha256(`order|${c.env.SESSION_SECRET}|${userId}`)).slice(0, 32)}`;
export async function tagUser(c: Ctx, tag: unknown) {
  if (typeof tag !== "string") return null;
  const id = tag.split(".")[0];
  return /^[0-9a-f-]{36}$/.test(id) && tag === (await orderTag(c, id)) ? id : null;
}

// ---------- all at once ----------
/**
 * Everything of the member's, read in one round trip to D1 (a batch). `extra` statements ride along in the same batch
 * (GET /me adds the linked accounts); their results come back as `more`.
 */
export async function storeOf(c: Ctx, userId: string, extra: D1PreparedStatement[] = []) {
  const [res, tag] = await Promise.all([
    c.env.DB.batch([itemsQuery(c, userId), cartQuery(c, userId), ordersQuery(c, userId), couponsQuery(c, userId), ...extra]),
    orderTag(c, userId),
  ]);
  const [items, cart, orders, coupons, ...more] = res;
  const store = {
    ...itemsFrom(items.results as ItemRow[]),
    cart: cartFrom(cart.results as CartRow[]),
    orders: ordersFrom(orders.results as OrderRow[]),
    coupons: couponsFrom(coupons.results as CouponRow[]),
    tag,
  };
  return { store, more };
}

export const getStore = signedIn(async (c, u) => json((await storeOf(c, u.id)).store));

/**
 * At sign-in: the guest's lists and cart from this browser are added to the account (nothing the account had is lost).
 * A cart line with the same reading and answers adds its quantity; new lines are added while there is room.
 */
export const mergeStore = signedIn(async (c, u, b) => {
  const at = now();
  const stmts: D1PreparedStatement[] = [];
  for (const kind of KINDS) {
    const list = Array.isArray(b[kind]) ? (b[kind] as unknown[]).slice(0, MAX_ITEMS) : [];
    // oldest first, so the newest keeps the newest time
    list.reverse().forEach((v, i) => {
      const it = v && typeof v === "object" ? (v as Record<string, unknown>) : { id: v };
      const id = listingId(it.id);
      if (id) stmts.push(addItem(c, u.id, kind, id, price(it.usd), at - list.length + i));
    });
  }
  const guest = cleanLines(b.cart);
  if (guest.length) {
    const cart = await cartOf(c, u.id);
    for (const l of guest) {
      const hit = cart.find((x) => x.id === l.id && sameAnswers(x.a, l.a));
      if (hit) hit.qty = Math.min(MAX_QTY, hit.qty + l.qty);
      else if (cart.length < MAX_LINES && !cart.some((x) => x.k === l.k)) cart.push(l);
    }
    stmts.push(...writeCart(c, u.id, cart));
  }
  if (stmts.length) await c.env.DB.batch(stmts);
  return json((await storeOf(c, u.id)).store);
});

/** Wipes the member's own things when the account is deleted; orders stay as sales records, without the member. */
export const forgetStatements = (c: Ctx, userId: string) => [
  c.env.DB.prepare("DELETE FROM member_items WHERE user_id = ?").bind(userId),
  c.env.DB.prepare("DELETE FROM cart_lines WHERE user_id = ?").bind(userId),
  c.env.DB.prepare("DELETE FROM member_coupons WHERE user_id = ?").bind(userId),
  c.env.DB.prepare("UPDATE orders SET user_id = NULL WHERE user_id = ?").bind(userId),
];
