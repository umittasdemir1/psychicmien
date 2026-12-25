/**
 * A member's own things, kept only here (the browser holds no copy): favourites, the cart, the orders
 * paid on the site (written by webhook.ts) and the coupons given to them (scripts/coupon.ts).
 *
 *   GET  /me           (account.ts) who is signed in, with everything below: one request when a page opens
 *   GET  /store        everything at once again (after a change that failed)
 *   POST /store/merge  at sign-in: what this browser held as a guest (favourites, cart) is added to the account
 *   PUT|DELETE /favorites/{product code}   one reading on or off the favourites
 *   PUT  /cart         the cart as it is now (the page sends all of it, at most 4 lines)
 */
import { signedIn } from "./auth.ts";
import { fail, json, sha256, type Ctx } from "./http.ts";
import { membershipFrom, membershipQuery } from "./membership.ts";
import { notesFrom, notesQueries } from "./notes.ts";

const now = () => Math.floor(Date.now() / 1000);

// ---------- favourites (member_items, kind 'fav') ----------
const MAX_FAV = 200;
const productId = (v: unknown) => (typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : null);

type Fav = { id: number };
const favQuery = (c: Ctx, userId: string) =>
  c.env.DB.prepare("SELECT product_id FROM member_items WHERE user_id = ? AND kind = 'fav' ORDER BY added_at DESC, rowid DESC").bind(userId);
const favFrom = (rows: { product_id: number }[]): Fav[] => rows.map((r) => ({ id: r.product_id }));
const favOf = async (c: Ctx, userId: string) => ({ fav: favFrom((await favQuery(c, userId).all<{ product_id: number }>()).results) });

const addFav = (c: Ctx, userId: string, id: number, at: number) =>
  c.env.DB.prepare("INSERT OR IGNORE INTO member_items (user_id, kind, product_id, added_at) VALUES (?, 'fav', ?, ?)").bind(userId, id, at);

/** The reading of `/favorites/{product code}`, or null. */
export const favPath = (path: string) => {
  const m = path.match(/^\/favorites\/(\d{1,15})$/);
  return m ? productId(Number(m[1])) : null;
};

/** PUT /favorites/{product code}: the reading among the favourites. DELETE: out of them. Both answer with the favourites. */
export const putFav = signedIn(async (c, u) => {
  const id = favPath(c.url.pathname.replace(/\/+$/, ""));
  if (!id) return fail("BAD_REQUEST", "Request refused.", 400);
  const n = await c.env.DB.prepare("SELECT count(*) AS n FROM member_items WHERE user_id = ? AND kind = 'fav'").bind(u.id).first<{ n: number }>();
  if ((n?.n ?? 0) >= MAX_FAV) return fail("TOO_MANY", "This list is full.", 400);
  await addFav(c, u.id, id, now()).run();
  return json(await favOf(c, u.id));
});
export const deleteFav = signedIn(async (c, u) => {
  const id = favPath(c.url.pathname.replace(/\/+$/, ""));
  if (!id) return fail("BAD_REQUEST", "Request refused.", 400);
  await c.env.DB.prepare("DELETE FROM member_items WHERE user_id = ? AND kind = 'fav' AND product_id = ?").bind(u.id, id).run();
  return json(await favOf(c, u.id));
});

// ---------- the cart ----------
const MAX_LINES = 4;
const MAX_QTY = 20;
type Line = { k: string; id: number; qty: number; a: Record<string, string> };

/** A line as the page sends it, checked: its key, reading, quantity and answers (short strings under short names). */
function cleanLine(v: unknown): Line | null {
  if (!v || typeof v !== "object") return null;
  const l = v as Record<string, unknown>;
  const id = productId(l.id);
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

type CartRow = { line_key: string; product_id: number; qty: number; answers: string };
const cartQuery = (c: Ctx, userId: string) =>
  c.env.DB.prepare("SELECT line_key, product_id, qty, answers FROM cart_lines WHERE user_id = ? ORDER BY pos").bind(userId);
const cartFrom = (rows: CartRow[]): Line[] => rows.map((r) => ({ k: r.line_key, id: r.product_id, qty: r.qty, a: JSON.parse(r.answers || "{}") }));
const cartOf = async (c: Ctx, userId: string) => cartFrom((await cartQuery(c, userId).all<CartRow>()).results);

const writeCart = (c: Ctx, userId: string, lines: Line[]) => [
  c.env.DB.prepare("DELETE FROM cart_lines WHERE user_id = ?").bind(userId),
  ...lines.map((l, pos) => c.env.DB.prepare("INSERT INTO cart_lines (user_id, line_key, product_id, qty, answers, pos) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(userId, l.k, l.id, l.qty, JSON.stringify(l.a), pos)),
  // since when it stands still: a cart left waiting may get a coupon (migration 0026)
  c.env.DB.prepare("UPDATE users SET cart_at = ? WHERE id = ?").bind(lines.length ? now() : null, userId),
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
// `asked`: when the member asked for a refund that is still open (the order shows "Refund requested")
type Order = { id: string; status: string; currency: string; total: number; refunded: number; refundedCharged: number; lines: { id: number; qty: number }[]; at: number; asked: number | null; delivered: number | null };
type OrderRow = { id: string; status: string; currency: string; total: number; refunded: number; refunded_charged: number; lines: string; paid_at: number; asked: number | null; delivered_at: number | null };
const ordersQuery = (c: Ctx, userId: string) =>
  c.env.DB.prepare(`SELECT o.id, o.status, o.currency, o.total, o.refunded, o.refunded_charged, o.lines, o.paid_at, o.delivered_at, r.created_at AS asked
    FROM orders o LEFT JOIN refund_requests r ON r.order_id = o.id AND r.status = 'open' WHERE o.user_id = ? ORDER BY o.paid_at DESC LIMIT 100`).bind(userId);
/** The member's orders, as the menu and the orders page show them. */
export const ordersOf = async (c: Ctx, userId: string) => ordersFrom((await ordersQuery(c, userId).all<OrderRow>()).results);
const ordersFrom = (rows: OrderRow[]): Order[] =>
  rows.map((r) => ({ id: r.id, status: r.status, currency: r.currency, total: r.total, refunded: r.refunded, refundedCharged: r.refunded_charged, lines: JSON.parse(r.lines), at: r.paid_at, asked: r.asked, delivered: r.delivered_at }));

// ---------- coupons ----------
/** `stack` false: taken off the full price instead of the shop-wide sale (migration 0009). */
/** `amounts`: a flat coupon in the other currencies, each paid with its own code at Whop (its name + the currency). */
type Coupon = { code: string; type: string; amount: number; currency: string | null; amounts?: Record<string, number>; product: number | null; expires: number | null; used: number | null; stack: boolean };
type CouponRow = { code: string; type: string; amount: number; currency: string | null; amounts: string | null; product_id: number | null; expires_at: number | null; used_at: number | null; stack: number };
const couponsQuery = (c: Ctx, userId: string) =>
  c.env.DB.prepare(`SELECT c.code, c.type, c.amount, c.currency, c.product_id, c.expires_at, c.stack, mc.used_at,
      (SELECT json_group_object(a.currency, a.amount) FROM coupon_amounts a WHERE a.coupon_id = c.whop_id) AS amounts, COALESCE(mc.given_at, c.created_at) AS given
    FROM coupons c LEFT JOIN member_coupons mc ON mc.whop_id = c.whop_id AND mc.user_id = ?1
    WHERE (c.everyone = 1 OR mc.user_id IS NOT NULL) AND NOT EXISTS (SELECT 1 FROM coupon_hidden h WHERE h.user_id = ?1 AND h.whop_id = c.whop_id)
    ORDER BY given DESC`).bind(userId);
const couponsFrom = (rows: CouponRow[]): Coupon[] =>
  rows.map((r) => ({ code: r.code, type: r.type, amount: r.amount, currency: r.currency, ...(r.type === "percent" || !r.amounts || r.amounts === "{}" ? {} : { amounts: JSON.parse(r.amounts) }), product: r.product_id, expires: r.expires_at, used: r.used_at, stack: r.stack !== 0 }));

/**
 * POST /coupons/hide { code }: a used or expired coupon out of "My coupons" for good (a live one stays: it can still
 * be used). Answers with the coupons.
 */
export const hideCoupon = signedIn(async (c, u, b) => {
  const code = typeof b.code === "string" ? b.code.trim().toUpperCase().slice(0, 40) : "";
  if (!code) return fail("BAD_REQUEST", "Request refused.", 400);
  const at = now();
  // rows are known by their serial (migration 0014): every used or ended row of the member's with this code
  await c.env.DB.prepare(`INSERT OR IGNORE INTO coupon_hidden (user_id, whop_id, hidden_at)
    SELECT ?1, c.whop_id, ?3 FROM coupons c LEFT JOIN member_coupons mc ON mc.whop_id = c.whop_id AND mc.user_id = ?1
    WHERE c.code = ?2 AND (c.everyone = 1 OR mc.user_id IS NOT NULL) AND (mc.used_at IS NOT NULL OR c.expires_at <= ?3)`).bind(u.id, code, at).run();
  return json({ coupons: couponsFrom((await couponsQuery(c, u.id).all<CouponRow>()).results) });
});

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
    c.env.DB.batch([favQuery(c, userId), cartQuery(c, userId), ordersQuery(c, userId), couponsQuery(c, userId), ...notesQueries(c.env.DB, userId, now()), membershipQuery(c.env.DB, userId), ...extra]),
    orderTag(c, userId),
  ]);
  const [fav, cart, orders, coupons, sent, own, seen, marks, daily, membership, ...more] = res;
  const store = {
    fav: favFrom(fav.results as { product_id: number }[]),
    cart: cartFrom(cart.results as CartRow[]),
    orders: ordersFrom(orders.results as OrderRow[]),
    coupons: couponsFrom(coupons.results as CouponRow[]),
    ...notesFrom([sent, own, seen, marks, daily]),
    membership: membershipFrom((membership.results as Parameters<typeof membershipFrom>[0][])[0]),
    tag,
  };
  return { store, more };
}

export const getStore = signedIn(async (c, u) => json((await storeOf(c, u.id)).store));

/**
 * At sign-in: the guest's favourites and cart from this browser are added to the account (nothing the account had is lost).
 * A cart line with the same reading and answers adds its quantity; new lines are added while there is room.
 */
export const mergeStore = signedIn(async (c, u, b) => {
  const at = now();
  const stmts: D1PreparedStatement[] = [];
  const list = Array.isArray(b.fav) ? (b.fav as unknown[]).slice(0, MAX_FAV) : [];
  // oldest first, so the newest keeps the newest time
  list.reverse().forEach((v, i) => {
    const id = productId(v && typeof v === "object" ? (v as Record<string, unknown>).id : v);
    if (id) stmts.push(addFav(c, u.id, id, at - list.length + i));
  });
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
  c.env.DB.prepare("DELETE FROM coupon_hidden WHERE user_id = ?").bind(userId),
  c.env.DB.prepare("DELETE FROM note_marks WHERE user_id = ?").bind(userId),
  c.env.DB.prepare("DELETE FROM daily_notes WHERE user_id = ?").bind(userId),
  c.env.DB.prepare("DELETE FROM member_codes WHERE user_id = ?").bind(userId),
  ...["orders", "memberships", "membership_payments", "credits"].map((t) => c.env.DB.prepare(`UPDATE ${t} SET user_id = NULL WHERE user_id = ?`).bind(userId)),
];
