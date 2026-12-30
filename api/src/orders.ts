/**
 * The orders page (/{lang}/orders/): one order in full, and a member's refund request.
 *
 *   GET  /orders/one?id=pay_…   the order with what was sent with each reading, how it was paid, the accepted
 *                               policies (an agreement id) and the latest refund request
 *   POST /orders/refund         { order, reason, note }: asks for a refund; kept in refund_requests and told to
 *                               ORDERS_EMAIL. The panel answers it (Whop refunds; the webhook marks the order).
 *
 * The answers sent with an order are kept 30 days after the payment (privacy policy), then emptied by
 * forgetAnswers, run each night (index.ts scheduled).
 */
import { signedIn } from "./auth.ts";
import { fail, json, limited, type Ctx } from "./http.ts";
import { ordersOf } from "./store.ts";
import { recordPayment } from "./webhook.ts";
import { langOf, refundAsked } from "./mails.ts";

const KEEP = 30 * 86400;
export const REASONS = ["not_received", "wrong_order", "not_happy", "other"] as const;

type Row = { id: string; status: string; currency: string; total: number; refunded: number; refunded_charged: number; lines: string; paid_at: number; details: string | null; method: string | null; delivered_at: number | null };
type Request = { reason: string; note: string | null; status: string; created_at: number; closed_at: number | null };

const orderRow = (c: Ctx, id: string, userId: string) =>
  c.env.DB.prepare("SELECT id, status, currency, total, refunded, refunded_charged, lines, paid_at, details, method, delivered_at FROM orders WHERE id = ? AND user_id = ?").bind(id, userId).first<Row>();

const PAYMENT = /^pay_[A-Za-z0-9]{6,40}$/;
/** An order: a payment, or a reading of a membership (membership.ts). */
const ORDER = /^(pay|cr)_[A-Za-z0-9]{6,40}$/;

export const getOrder = signedIn(async (c, u) => {
  const id = c.url.searchParams.get("id") ?? "";
  if (!ORDER.test(id)) return fail("NOT_FOUND", "No such order.", 404);
  let o = await orderRow(c, id, u.id);
  if (!o) return fail("NOT_FOUND", "No such order.", 404);
  const now = Math.floor(Date.now() / 1000);
  // an order written before its answers and payment method were kept: Whop still has them (within the 30 days)
  if (!o.method && o.paid_at > now - KEEP) {
    try { await recordPayment(c, id); o = (await orderRow(c, id, u.id)) ?? o; } catch (e) { console.error("order backfill", e instanceof Error ? e.message : String(e)); }
  }
  const [agreement, request, texts] = await Promise.all([
    c.env.DB.prepare("SELECT id FROM consents WHERE kind = 'order' AND ref = ? AND user_id = ?").bind(id, u.id).first<{ id: number }>(),
    c.env.DB.prepare("SELECT reason, note, status, created_at, closed_at FROM refund_requests WHERE order_id = ? ORDER BY id DESC LIMIT 1").bind(id).first<Request>(),
    c.env.DB.prepare("SELECT item, lang, text, sent_at AS at FROM order_texts WHERE order_id = ? AND user_id = ? AND sent_at > ? ORDER BY item").bind(id, u.id, now - KEEP).all<{ item: number; lang: string; text: string; at: number }>(),
  ]);
  return json({
    order: {
      id: o.id,
      status: o.status,
      currency: o.currency,
      total: o.total,
      refunded: o.refunded,
      refundedCharged: o.refunded_charged,
      lines: JSON.parse(o.lines),
      at: o.paid_at,
      delivered: o.delivered_at,
      method: o.method,
      details: o.details ? JSON.parse(o.details) : null,
      forgotten: o.paid_at <= now - KEEP, // the answers were emptied after 30 days
      agreement: agreement?.id ?? null,
      readings: texts.results.map((t) => ({ item: t.item, lang: t.lang, text: t.text, until: t.at + KEEP })), // written by the panel as it emails them
      request: request ? { reason: request.reason, note: request.note, status: request.status, at: request.created_at, closedAt: request.closed_at } : null,
    },
  });
});

export const requestRefund = signedIn(async (c, u, b) => {
  if (await limited(c, "refund", 5)) return fail("RATE_LIMITED", "Too many tries. Wait a minute.", 429);
  const id = typeof b.order === "string" ? b.order : "";
  const reason = REASONS.find((r) => r === b.reason);
  const note = typeof b.note === "string" ? b.note.trim().slice(0, 1000) || null : null;
  if (!PAYMENT.test(id) || !reason) return fail("BAD_REQUEST", "Choose a reason.", 400);
  const o = await orderRow(c, id, u.id);
  if (!o) return fail("NOT_FOUND", "No such order.", 404);
  if (o.status === "refunded") return fail("ALREADY_REFUNDED", "This order is already refunded.", 409);
  const now = Math.floor(Date.now() / 1000);
  const r = await c.env.DB.prepare("INSERT OR IGNORE INTO refund_requests (order_id, user_id, reason, note, created_at) VALUES (?, ?, ?, ?, ?)")
    .bind(id, u.id, reason, note, now).run();
  if (!r.meta.changes) return fail("ALREADY_ASKED", "A refund request for this order is already open.", 409);
  // the buyer hears it arrived, in their own language, else that of the site they ordered on
  const lang = u.contact_lang ?? (await c.env.DB.prepare("SELECT lang FROM orders WHERE id = ?").bind(id).first<{ lang: string | null }>())?.lang;
  c.ctx.waitUntil(refundAsked(c, { id, email: u.email, lang: langOf(lang), at: now }).catch(() => undefined));
  c.ctx.waitUntil(tellOrders(c, { order: o, email: u.email, name: [u.first_name, u.last_name].filter(Boolean).join(" "), reason, note }).catch((e) =>
    console.error("refund email", e instanceof Error ? e.message : String(e))));
  return json({ orders: await ordersOf(c, u.id) });
});

const REASON_WORDS: Record<(typeof REASONS)[number], string> = {
  not_received: "Okuma gelmedi",
  wrong_order: "Yanlış sipariş verdim",
  not_happy: "Okumadan memnun değilim",
  other: "Başka bir neden",
};

const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);

/** The shop is told of a refund request (in Turkish: it is for the shop, not the buyer). */
export async function tellOrders(c: Ctx, r: { order: Row; email: string; name: string; reason: (typeof REASONS)[number]; note: string | null }) {
  const no = r.order.id.replace(/^(pay|cr)_/, "").slice(0, 8).toUpperCase();
  const paid = `${r.order.total.toFixed(2)} ${r.order.currency.toUpperCase()}`;
  const rows: [string, string][] = [
    ["Sipariş", `#${no} (${r.order.id})`],
    ["Müşteri", `${r.name || "-"} <${r.email}>`],
    ["Ödenen", paid],
    ["Ödeme tarihi", new Date(r.order.paid_at * 1000).toISOString().replace("T", " ").slice(0, 16) + " UTC"],
    ["Neden", REASON_WORDS[r.reason]],
    ["Not", r.note ?? "-"],
  ];
  const text = `İade talebi\n\n${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nPanelden "İade et" ile iade edilir.`;
  const html = `<p><b>İade talebi</b></p><table cellpadding="4">${rows.map(([k, v]) => `<tr><td style="color:#6b6566">${esc(k)}</td><td>${esc(v).replace(/\n/g, "<br>")}</td></tr>`).join("")}</table><p>Panelden "İade et" ile iade edilir.</p>`;
  await c.env.EMAIL.send({
    from: { email: c.env.MAIL_FROM, name: c.env.MAIL_NAME },
    to: c.env.ORDERS_EMAIL,
    replyTo: r.email,
    subject: `İade talebi #${no} · ${REASON_WORDS[r.reason]}`,
    html,
    text,
  });
}

/** Each night: the answers sent with orders older than 30 days are emptied, and the readings sent 30 days ago deleted (privacy policy). */
export async function forgetAnswers(env: Env) {
  const before = Math.floor(Date.now() / 1000) - KEEP;
  await env.DB.prepare("UPDATE orders SET details = NULL WHERE details IS NOT NULL AND paid_at <= ?").bind(before).run();
  await env.DB.prepare("DELETE FROM order_texts WHERE sent_at <= ?").bind(before).run();
}
