/**
 * "Download my data" (#31): GET /me/export, everything kept about the signed-in member as one JSON file, in words a
 * person can follow. What is left out is ours, not about them: the password's scrambled form, session tokens, the keys
 * a device is reached by, Whop's internal numbers. A new table about members is added here too (and to the deletion in
 * profile.ts): api/tests/account.test.ts fails until it is.
 */
import { publicUser, signedIn } from "./auth.ts";
import { json, limited, RATE_LIMITED } from "./http.ts";

type Row = Record<string, unknown>;
const day = (s: unknown) => (typeof s === "number" && s > 0 ? new Date(s * 1000).toISOString() : null);
const parsed = (s: unknown) => { try { return typeof s === "string" ? JSON.parse(s) : null; } catch { return null; } };
const base64 = (b: ArrayBuffer) => { let out = ""; for (const x of new Uint8Array(b)) out += String.fromCharCode(x); return btoa(out); };

export const exportData = signedIn(async (c, u) => {
  if (await limited(c, "export", 3)) return RATE_LIMITED();
  const mine = (sql: string) => c.env.DB.prepare(sql).bind(u.id);
  const NAME = "(SELECT t.name FROM product_texts t WHERE t.product_id = x.product_id AND t.lang = 'en') AS name";
  const [user, sessions, links, favs, cart, orders, refunds, coupons, consents, devices, memberships, payments, credits, list, names, daily, apps, texts] = (await c.env.DB.batch<Row>([
    mine("SELECT created_at, last_login, terms_at FROM users WHERE id = ?"),
    mine("SELECT created_at, expires_at FROM auth_sessions WHERE user_id = ? ORDER BY created_at DESC"),
    mine("SELECT provider, email, linked_at FROM oauth_links WHERE user_id = ?"),
    mine(`SELECT x.product_id, x.added_at, ${NAME} FROM member_items x WHERE x.user_id = ? ORDER BY x.added_at DESC`),
    mine(`SELECT x.product_id, x.qty, x.answers, ${NAME} FROM cart_lines x WHERE x.user_id = ? ORDER BY x.pos`),
    mine("SELECT * FROM orders WHERE user_id = ? ORDER BY paid_at DESC"),
    mine("SELECT order_id, reason, note, status, created_at, closed_at FROM refund_requests WHERE user_id = ? ORDER BY created_at DESC"),
    mine("SELECT k.code, m.given_at, m.used_at FROM member_coupons m JOIN coupons k ON k.whop_id = m.whop_id WHERE m.user_id = ? UNION ALL SELECT code, NULL, used_at FROM member_codes WHERE user_id = ?1"),
    mine("SELECT kind, granted, lang, text_version, at, ref, name, ip, place, device FROM consents WHERE user_id = ? ORDER BY at DESC"),
    mine("SELECT lang, tz, offers, sales, coupons, news, orders, sign, created_at FROM push_subs WHERE user_id = ? ORDER BY created_at DESC"),
    mine("SELECT * FROM memberships WHERE user_id = ? ORDER BY created_at DESC"),
    mine("SELECT id, COALESCE(amount, usd) AS amount, currency, refunded, paid_at FROM membership_payments WHERE user_id = ? ORDER BY paid_at DESC"),
    mine("SELECT status, given_at, used_at, order_id FROM credits WHERE user_id = ? ORDER BY given_at DESC"),
    c.env.DB.prepare("SELECT ? AS lang, status, created_at, confirmed_at FROM subscribers WHERE email = ?").bind(u.contact_lang ?? u.lang, u.email.toLowerCase()),
    c.env.DB.prepare("SELECT product_id, name FROM product_texts WHERE lang = 'en'"),
    mine("SELECT sign, title, body, at FROM daily_notes WHERE user_id = ?"),
    mine("SELECT kind, lang, at FROM installs WHERE user_id = ? ORDER BY at DESC"),
    mine("SELECT order_id, item, text, sent_at FROM order_texts WHERE user_id = ? ORDER BY sent_at DESC, item"),
  ])).map((r) => r.results);
  const marks = (await mine("SELECT note, mark, at FROM note_marks WHERE user_id = ?").all<Row>()).results;
  const nameOf = new Map(names.map((n) => [n.product_id, n.name]));
  const photo = u.avatar?.startsWith("photo:") ? await c.env.KV.getWithMetadata<{ type: string }>(`avatar:${u.id}`, "arrayBuffer") : null;
  const { id: _id, terms: _terms, avatar, ...profile } = publicUser(u);

  const res = json({
    about: `Everything ${c.env.MAIL_NAME} keeps about your account. Times are in UTC. Questions: legal@wizyclub.com`,
    exportedAt: new Date().toISOString(),
    profile: {
      ...profile, joined: day(user[0]?.created_at), lastSignIn: day(user[0]?.last_login), termsAccepted: day(user[0]?.terms_at),
      picture: photo?.value ? `data:${photo.metadata?.type ?? "image/jpeg"};base64,${base64(photo.value)}` : avatar?.replace(/^preset:/, "") ?? null,
    },
    signedInBrowsers: sessions.map((s) => ({ since: day(s.created_at), until: day(s.expires_at) })),
    linkedAccounts: links.map((l) => ({ provider: l.provider, email: l.email, linked: day(l.linked_at) })),
    favorites: favs.map((f) => ({ reading: f.name ?? f.product_id, added: day(f.added_at) })),
    cart: cart.map((l) => ({ reading: l.name ?? l.product_id, quantity: l.qty, answers: parsed(l.answers) })),
    orders: orders.map((o) => ({
      number: o.id, paid: day(o.paid_at), email: o.email, status: o.status, amount: o.total, currency: String(o.currency).toUpperCase(), refunded: o.refunded_charged, method: o.method, language: o.lang,
      cameFrom: o.source, delivered: day(o.delivered_at), membership: o.tier,
      readings: ((parsed(o.lines) ?? []) as { id: number; qty: number }[]).map((l) => ({ reading: nameOf.get(l.id) ?? l.id, quantity: l.qty })),
      whatYouSent: parsed(o.details), // emptied 30 days after the payment
    })),
    readingsSent: texts.map((r) => ({ order: r.order_id, sent: day(r.sent_at), text: r.text })), // deleted 30 days after they were sent
    refundRequests: refunds.map((r) => ({ order: r.order_id, reason: r.reason, note: r.note, status: r.status, asked: day(r.created_at), closed: day(r.closed_at) })),
    coupons: coupons.map((k) => ({ code: k.code, given: day(k.given_at), used: day(k.used_at) })),
    memberships: memberships.map((m) => ({
      plan: m.tier, status: m.status, started: day(m.created_at), periodStart: day(m.period_start), periodEnd: day(m.period_end), cancelled: !!m.cancel_at_end, nextPlan: m.next_tier,
      price: m.price, currency: m.currency, stayDiscountTaken: day(m.offer_at), cameFrom: m.source, forCompassReading: parsed(m.profile),
    })),
    membershipPayments: payments.map((p) => ({ number: p.id, paid: day(p.paid_at), amount: p.amount, currency: p.currency, refundedUsd: p.refunded })),
    membershipReadings: credits.map((r) => ({ status: r.status, opened: day(r.given_at), used: day(r.used_at), order: r.order_id })),
    newsletter: list[0] ? { status: list[0].status, language: list[0].lang, signedUp: day(list[0].created_at), confirmed: day(list[0].confirmed_at) } : null,
    acceptedTexts: consents.map((a) => ({
      kind: a.kind, accepted: !!a.granted, at: day(a.at), texts: a.text_version, language: a.lang, order: a.ref, name: a.name, ip: a.ip, place: a.place, device: a.device,
    })),
    notificationDevices: devices.map((d) => ({
      since: day(d.created_at), language: d.lang, timeZone: d.tz, horoscopeSign: d.sign, sales: !!d.sales, coupons: !!d.coupons, news: !!d.news, orders: !!d.orders,
    })),
    installedApps: apps.map((a) => ({ device: a.kind, language: a.lang, firstOpened: day(a.at) })),
    notificationMarks: marks.map((m) => ({ notification: m.note, mark: m.mark, at: day(m.at) })),
    lastDailyHoroscope: daily[0] ? { sign: daily[0].sign, title: daily[0].title, text: daily[0].body, at: day(daily[0].at) } : null,
  });
  res.headers.set("content-disposition", 'attachment; filename="wizyclub-data.json"');
  return res;
});
