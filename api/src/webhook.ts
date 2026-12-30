/**
 * Whop's webhook (POST /webhooks/whop): every payment, refund and dispute of the site's cart writes its order to D1
 * (table orders), where the member sees it under "Orders" and the panel reads it later.
 *
 * Whop signs `{webhook-id}.{webhook-timestamp}.{raw body}` with HMAC-SHA256, keyed with the UTF-8 bytes of the whole
 * `ws_...` secret (WHOP_WEBHOOK_SECRET), and sends `v1,<base64>` in `webhook-signature` (docs.whop.com/developer/guides/
 * webhooks). Delivery is at least once and in any order: each delivery is done once (by webhook-id, in KV), and the
 * payment itself is read back from Whop's API, so the order always holds the latest state whatever came first.
 */
import { agreementRow, keepTexts, versionsOf } from "./agreements.ts";
import { fail, json, type Ctx } from "./http.ts";
import { recordMembershipPayment, refreshMembership, tierOfPlan } from "./membership.ts";
import { tellPartnerShare, unpaidPartner } from "./partners.ts";
import { tagUser } from "./store.ts";
import { whop } from "./whop.ts";
import type { PaidPayment } from "./receipt.ts";
import { langOf, orderReceived, refundMade, shopDispute, shopNewOrder, shopRefund } from "./mails.ts";

const TOLERANCE = 5 * 60;

const enc = new TextEncoder();
async function signature(secret: string, msg: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(msg)))));
}
function sameText(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** True when the delivery is Whop's: the signature matches and it is at most 5 minutes old. */
export async function signedByWhop(secret: string, id: string | null, ts: string | null, header: string | null, raw: string, at = Date.now() / 1000) {
  if (!secret || !id || !ts || !header || !/^\d+$/.test(ts) || Math.abs(at - Number(ts)) > TOLERANCE) return false;
  const want = await signature(secret, `${id}.${ts}.${raw}`);
  return header.split(" ").some((part) => part.startsWith("v1,") && sameText(part.slice(3), want));
}

type Money = { amount?: string | number } | string | number | null | undefined;
const num = (m: Money) => {
  const v = m != null && typeof m === "object" ? m.amount : m;
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};
const seconds = (iso: unknown) => (typeof iso === "string" && !Number.isNaN(Date.parse(iso)) ? Math.floor(Date.parse(iso) / 1000) : null);

type Payment = PaidPayment & {
  id: string; status?: string; currency?: string; total?: Money; amount_charged?: { currency?: string; amount?: string } | null;
  usd_total?: Money; refunded_amount?: Money;
  membership_id?: string | null; variant_id?: string | null; billing_reason?: string | null;
  paid_at?: string | null; created_at?: string; promo_code_id?: string | null; customer_email?: string | null;
  user?: { email?: string | null; name?: string | null; username?: string | null } | null; metadata?: Record<string, unknown> | null;
  // who paid, from where and on what: kept with the acceptance of the policies (agreements.ts)
  presentment_refunded_amount?: Money; payment_method_type?: string | null;
  billing_address?: { name?: string | null } | null; ip_address?: string | null; user_agent?: string | null;
  risk_analysis?: { ip_city?: string | null; ip_country?: string | null } | null;
};

/** The readings of the order, from the metadata the checkout page sent: "1_reading": "<product code> x<quantity>". The
 * first payments (one reading, before the cart, 2026-12-18/19) carried only "etsy_listing_id". Payments made before
 * the readings had their own codes (2026-12-22) carry Etsy listing ids: oldToCodes() turns them into codes. */
function linesOf(meta: Record<string, unknown>) {
  const single = String(meta.etsy_listing_id ?? "");
  if (!Object.keys(meta).some((k) => /^\d+_reading$/.test(k))) return /^\d+$/.test(single) ? [{ id: Number(single), qty: 1 }] : [];
  return Object.keys(meta)
    .map((k) => k.match(/^(\d+)_reading$/)?.[1])
    .filter((n): n is string => !!n)
    .sort((a, b) => Number(a) - Number(b))
    .map((n) => String(meta[`${n}_reading`]).match(/^(\d+) x(\d+)$/))
    .filter((m): m is RegExpMatchArray => !!m)
    .map((m) => ({ id: Number(m[1]), qty: Number(m[2]) }));
}

/** Lines with an id a reading had before its code (product_old_ids, migration 0012) get the reading's code. */
async function oldToCodes(c: Ctx, lines: { id: number; qty: number }[]) {
  const old = lines.filter((l) => l.id > 999_999).map((l) => l.id);
  if (!old.length) return lines;
  const { results } = await c.env.DB.prepare(`SELECT old_id, product_id FROM product_old_ids WHERE old_id IN (${old.map(() => "?").join(",")})`)
    .bind(...old).all<{ old_id: number; product_id: number }>();
  const code = new Map(results.map((r) => [r.old_id, r.product_id]));
  return lines.map((l) => ({ ...l, id: code.get(l.id) ?? l.id }));
}

/**
 * What the buyer sent with each reading, from the same metadata: "1_name", "1_birth", ..., a long answer in parts
 * ("1_questions_1", "1_questions_2"), in the order of the lines. Shown on the order's page, emptied after 30 days.
 */
function detailsOf(meta: Record<string, unknown>) {
  // the first payments (one reading, before the cart, 2026-12-18/19) carried the answers without a number
  if (!Object.keys(meta).some((k) => /^\d+_reading$/.test(k))) {
    return [Object.fromEntries(["name", "birth", "country", "questions", "second"].filter((k) => meta[k]).map((k) => [k, String(meta[k])]))];
  }
  const numbers = Object.keys(meta).map((k) => k.match(/^(\d+)_reading$/)?.[1]).filter((n): n is string => !!n).sort((a, b) => Number(a) - Number(b));
  return numbers.map((n) => {
    const out: Record<string, string> = {};
    const keys = Object.keys(meta).filter((k) => k.startsWith(`${n}_`) && k !== `${n}_reading`);
    for (const k of keys) {
      const m = k.slice(n.length + 1).match(/^([a-z]+)(?:_(\d+))?$/);
      if (!m || (m[2] && out[m[1]] !== undefined)) continue;
      out[m[1]] = m[2]
        ? keys.filter((x) => x.startsWith(`${n}_${m[1]}_`)).sort((a, b) => Number(a.split("_").pop()) - Number(b.split("_").pop())).map((x) => String(meta[x])).join("")
        : String(meta[k]);
    }
    return out;
  });
}

/** Which link or site brought the sale (src/scripts/site/source.js): "instagram|bio|spring". It comes from the browser: only its own signs. */
const sourceIn = (meta: Record<string, unknown>) =>
  typeof meta.source === "string" && /^[\p{L}\p{N} ._-]{1,60}(\|[\p{L}\p{N} ._-]{0,60}){0,2}$/u.test(meta.source) ? meta.source : null;

/** Whose payment it is: the signed tag the page sent, else the member with the buyer's email. */
async function buyerOf(c: Ctx, tag: unknown, email: string | null) {
  return (await tagUser(c, tag))
    ?? (email ? (await c.env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first<{ id: string }>())?.id ?? null : null);
}

/** The texts ticked before paying, as a row to write (kept once per payment, also for guests: by email). */
async function agreementOf(c: Ctx, p: Payment, meta: Record<string, unknown>, box: "checkout" | "membership", o: { userId: string | null; email: string | null; lang: string | null; at: number }) {
  const version = versionsOf(meta.consent, ["terms", "refunds", "delivery"], box);
  if (!version) return null;
  const place = [p.risk_analysis?.ip_city, p.risk_analysis?.ip_country].filter(Boolean).join(", ") || null;
  const row = await agreementRow(c, {
    userId: o.userId, email: o.email, kind: "order", version, lang: o.lang ?? "en", at: o.at, ref: p.id,
    name: p.billing_address?.name?.trim() || p.user?.name?.trim() || null, ip: p.ip_address ?? null, place, device: p.user_agent?.slice(0, 500) ?? null,
  });
  return { row, version };
}

/** Part of a payment, in dollars: `total` was worth `usd` when it was paid. */
const inUsd = (part: number, total: number, usd: number) => (total > 0 ? Math.round((part / total) * usd * 100) / 100 : 0);

/** A payment of a membership (membership.ts): not an order. */
async function membershipPaid(c: Ctx, p: Payment, meta: Record<string, unknown>) {
  const usd = num(p.usd_total) ?? num(p.total), paidAt = seconds(p.paid_at);
  if (usd === null || usd <= 0 || paidAt === null) {
    // a renewal that failed or waits for the bank's approval: the member is told, with the link once Whop has it
    if (p.membership_id && p.billing_reason === "subscription_cycle") await refreshMembership(c.env, p.membership_id);
    return;
  }
  const email = (p.customer_email ?? p.user?.email ?? null)?.trim().toLowerCase() || null;
  const userId = await buyerOf(c, meta.member, email);
  // accepted at the first payment; a renewal only carries its metadata again
  if (p.billing_reason === "subscription_create") {
    const lang = typeof meta.lang === "string" && /^(en|es|tr|ar|ru)$/.test(meta.lang) ? meta.lang : null;
    const agreed = await agreementOf(c, p, meta, "membership", { userId, email, lang, at: paidAt });
    if (agreed) {
      await agreed.row.run();
      await keepTexts(c, lang ?? "en", agreed.version).catch((e) => console.error("keepTexts", e instanceof Error ? e.message : String(e)));
    }
  }
  // Whop counts total and refunds in the plan's currency; what is kept of a refund is in dollars, as the payment
  const total = num(p.total) ?? usd, back = num(p.refunded_amount) ?? 0;
  const refunded = inUsd(back, total, usd);
  const amount = num(p.amount_charged) ?? total, currency = (p.amount_charged?.currency ?? p.currency ?? "usd").toUpperCase();
  const before = (await c.env.DB.prepare("SELECT refunded FROM membership_payments WHERE id = ?").bind(p.id).first<{ refunded: number }>())?.refunded ?? 0;
  await recordMembershipPayment(c.env, p, { userId, usd, refunded, amount, currency, paidAt });
  const source = p.membership_id && p.billing_reason === "subscription_create" ? sourceIn(meta) : null;
  if (source) await c.env.DB.prepare("UPDATE memberships SET source = COALESCE(source, ?) WHERE id = ?").bind(source, p.membership_id!).run();
  if (refunded > before + 0.005) {
    const r = { id: p.id, email, refunded: Math.round((num(p.presentment_refunded_amount) ?? (refunded / usd) * amount) * 100) / 100, currency, full: refunded >= usd - 0.005, membership: p.membership_id ?? undefined };
    c.ctx.waitUntil(Promise.allSettled([refundMade(c, { ...r, lang: langOf((await ownLang(c, userId)) ?? meta.lang) }), shopRefund(c, r)]));
  }
}

/** Reads the payment from Whop and writes (or updates) its order. Payments not made with the site's cart are left. */
export async function recordPayment(c: Ctx, paymentId: string) {
  const p = await whop<Payment>(c.env, "GET", `/payments/${encodeURIComponent(paymentId)}`);
  if (!p) return;
  const meta = p.metadata ?? {};
  if (p.membership_id && (await tierOfPlan(c.env, p.variant_id))) return membershipPaid(c, p, meta);
  const lines = await oldToCodes(c, linesOf(meta));
  if (!lines.length) return;
  // total and refunds are in the plan's currency; amount_charged is what the buyer paid. Orders keep the refund in dollars
  const total = num(p.total);
  const paidAt = seconds(p.paid_at);
  if (total === null || paidAt === null) return; // not paid (yet): no order
  const refunded = num(p.refunded_amount) ?? 0;
  const status = refunded > 0 ? (refunded >= total - 0.005 ? "refunded" : "partly_refunded") : "paid";
  const charged = num(p.amount_charged) ?? total;
  const refundedCharged = num(p.presentment_refunded_amount) ?? (total > 0 ? (refunded / total) * (num(p.amount_charged) ?? total) : 0);
  const details = detailsOf(meta);
  const currency = (p.amount_charged?.currency ?? p.currency ?? "usd").toLowerCase();
  const email = (p.customer_email ?? p.user?.email ?? null)?.trim().toLowerCase() || null;
  const byTag = await tagUser(c, meta.member);
  const userId = byTag ?? (await buyerOf(c, null, email));
  const lang = typeof meta.lang === "string" ? meta.lang.slice(0, 5) : null;
  const written = (await ownLang(c, userId)) ?? lang; // the site's language stays with the agreement only
  const now = Math.floor(Date.now() / 1000);
  // what the order was before this event: a new order and a new refund are emailed (mails.ts, once each)
  const before = await c.env.DB.prepare("SELECT refunded_charged FROM orders WHERE id = ?").bind(p.id).first<{ refunded_charged: number }>();
  const stmts = [
    // the answers are written while the order is under 30 days old, never again after they were emptied
    c.env.DB.prepare(`INSERT INTO orders (id, user_id, email, status, currency, total, refunded, usd_total, lines, promo_code_id, lang, paid_at, updated_at, details, method, refunded_charged, tier, source)
      VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, CASE WHEN ?12 > ?13 - 30 * 86400 THEN ?14 END, ?15, ?16,
        (SELECT m.tier FROM memberships m WHERE m.user_id = ?2 AND m.status = 'active' AND m.period_end > ?12 ORDER BY m.tier = 'premium' DESC LIMIT 1), ?17)
      ON CONFLICT (id) DO UPDATE SET user_id = COALESCE(orders.user_id, excluded.user_id), email = COALESCE(excluded.email, orders.email),
        status = excluded.status, total = excluded.total, refunded = excluded.refunded, usd_total = excluded.usd_total, updated_at = excluded.updated_at,
        details = CASE WHEN orders.paid_at > excluded.updated_at - 30 * 86400 THEN COALESCE(orders.details, excluded.details) ELSE orders.details END,
        source = COALESCE(orders.source, excluded.source), method = COALESCE(excluded.method, orders.method), refunded_charged = excluded.refunded_charged`)
      .bind(p.id, userId, email, status, currency, charged, inUsd(refunded, total, num(p.usd_total) ?? total), num(p.usd_total) ?? total, JSON.stringify(lines), p.promo_code_id ?? null, written, paidAt, now,
        details.some((d) => Object.keys(d).length) ? JSON.stringify(details) : null, p.payment_method_type ?? null, Math.round(refundedCharged * 100) / 100, sourceIn(meta)),
    // a refund closes the member's open request for it (the panel's tap, or one made at Whop)
    ...(refunded > 0 ? [c.env.DB.prepare("UPDATE refund_requests SET status = 'refunded', closed_at = ? WHERE order_id = ? AND status = 'open'").bind(now, p.id)] : []),
  ];
  // the terms, refund and delivery texts ticked before paying (kept once per payment, also for guests: by email)
  // (with who paid: the card holder's name, the IP address and its place, the browser, as Whop saw them)
  const agreed = await agreementOf(c, p, meta, "checkout", { userId, email, lang, at: paidAt });
  if (agreed) stmts.push(agreed.row);
  // a member's cart is paid: it empties in the account (also when the tab closed before the thank-you page)
  if (byTag && !(await c.env.DB.prepare("SELECT 1 FROM orders WHERE id = ?").bind(p.id).first())) {
    stmts.push(c.env.DB.prepare("DELETE FROM cart_lines WHERE user_id = ?").bind(byTag));
    stmts.push(c.env.DB.prepare("UPDATE users SET cart_at = NULL WHERE id = ?").bind(byTag));
  }
  if (p.promo_code_id) stmts.push(c.env.DB.prepare("UPDATE member_codes SET used_at = COALESCE(used_at, ?) WHERE whop_id = ?").bind(paidAt, p.promo_code_id));
  // a coupon of the member's that this order used is spent (a coupon for every member gets its row here)
  if (userId && p.promo_code_id) {
    const coupon = await c.env.DB.prepare("SELECT whop_id FROM coupons WHERE whop_id = ?1 UNION SELECT coupon_id FROM coupon_amounts WHERE whop_id = ?1").bind(p.promo_code_id).first<{ whop_id: string }>();
    if (coupon) {
      stmts.push(c.env.DB.prepare(`INSERT INTO member_coupons (user_id, whop_id, given_at, used_at) VALUES (?1, ?2, ?3, ?3)
        ON CONFLICT (user_id, whop_id) DO UPDATE SET used_at = COALESCE(member_coupons.used_at, excluded.used_at)`).bind(userId, coupon.whop_id, paidAt));
    }
  }
  await c.env.DB.batch(stmts);
  // the texts and the sentence accepted, as the site serves them, kept once each (a failure leaves the order written)
  if (agreed) await keepTexts(c, lang ?? "en", agreed.version).catch((e) => console.error("keepTexts", e instanceof Error ? e.message : String(e)));

  const lg = langOf(written);
  const paidBack = Math.round(refundedCharged * 100) / 100;
  const mails: Promise<unknown>[] = [];
  const partner = unpaidPartner(sourceIn(meta), lines);
  if (!before && status !== "refunded") {
    const facts = { id: p.id, email, lang: lg, member: !!userId, lines, paidAt };
    mails.push(orderReceived(c, { ...facts, payment: p }));
    mails.push(shopNewOrder(c, {
      ...facts, name: p.billing_address?.name?.trim() || p.user?.name?.trim() || null, charged, currency, usd: num(p.usd_total) ?? total,
      method: p.payment_method_type ?? null, promo: p.promo_code_id ?? null, source: sourceIn(meta), details,
    }));
    if (partner) mails.push(tellPartnerShare(c, { id: p.id, name: partner, buyer: p.user?.username ?? null, charged, currency, usd: num(p.usd_total), paidAt }));
  }
  if (paidBack > (before?.refunded_charged ?? 0) + 0.005) {
    const r = { id: p.id, email, refunded: paidBack, currency, full: status === "refunded" };
    mails.push(refundMade(c, { ...r, lang: lg }), shopRefund(c, { ...r, partner }));
  }
  if (mails.length) c.ctx.waitUntil(Promise.allSettled(mails));
}

/** The language a member chose in their profile: what we write to them, and their reading, is in it. */
const ownLang = async (c: Ctx, userId: string | null) =>
  userId ? ((await c.env.DB.prepare("SELECT contact_lang FROM users WHERE id = ?").bind(userId).first<{ contact_lang: string | null }>())?.contact_lang ?? null) : null;

/** Which payment an event is about: a payment event carries the payment, a refund or dispute names it. */
function paymentOf(type: string, data: Record<string, unknown> | undefined) {
  if (!data) return null;
  const id = type.startsWith("payment.") ? data.id : ((data.payment as { id?: unknown } | undefined)?.id ?? data.payment_id);
  return typeof id === "string" && id.startsWith("pay_") ? id : null;
}

/** The membership an event is about, when it is on one of our two plans (a one-time reading is a membership at Whop too). */
async function membershipOf(env: Env, type: string, data: Record<string, unknown> | undefined) {
  const id = type.startsWith("membership.") ? data?.id : null;
  if (typeof id !== "string" || !id.startsWith("mem_")) return null;
  const plan = data!.variant_id ?? data!.plan_id;
  return plan === undefined || (await tierOfPlan(env, plan)) ? id : null;
}

export async function whopWebhook(c: Ctx) {
  const raw = await c.req.text();
  const id = c.req.headers.get("webhook-id");
  if (!(await signedByWhop(c.env.WHOP_WEBHOOK_SECRET, id, c.req.headers.get("webhook-timestamp"), c.req.headers.get("webhook-signature"), raw))) {
    return fail("BAD_SIGNATURE", "Not signed by Whop.", 401);
  }
  // The webhook takes every event type (user's choice, 2026-12-20, for later use): payments, refunds,
  // disputes and memberships (membership.ts) are looked at; the rest are answered and left, without a read or a write.
  const ev = JSON.parse(raw) as { type?: string; data?: Record<string, unknown> };
  const payment = paymentOf(ev.type ?? "", ev.data);
  const membership = await membershipOf(c.env, ev.type ?? "", ev.data);
  if (!payment && !membership) return json({ ok: true, ignored: true });
  const seen = `wh:${id}`;
  if (await c.env.KV.get(seen)) return json({ ok: true, seen: true });
  // a failure answers 500: Whop tries again
  if (membership) await refreshMembership(c.env, membership);
  if (payment) await recordPayment(c, payment);
  // a dispute (chargeback) is told to the shop at once: it has a deadline
  if (payment && (ev.type ?? "").startsWith("dispute")) c.ctx.waitUntil(shopDispute(c, { payment, type: ev.type ?? "dispute", dispute: ev.data ?? {} }).catch(() => undefined));
  await c.env.KV.put(seen, "1", { expirationTtl: 7 * 24 * 3600 });
  return json({ ok: true });
}
