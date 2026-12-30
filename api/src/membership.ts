/**
 * Paid memberships, Plus and Premium (docs/plan/abonelik.md). Whop keeps the card and charges it each month; every event
 * of its webhook only says "look again": the membership is read back from Whop, so events that come twice, late or in the
 * wrong order do no harm. What the member gets is worked out here:
 *   - the members' reading (COMPASS): Plus on days 0 and 14 of the paid month, Premium on days 0, 7, 14 and 21; never two
 *     waiting at once, and only for a month whose payment stands. Asked for with one tap, it becomes an order of 0 $.
 *   - a discount on every other reading: a single-use Whop code made for the member at checkout.
 *
 *   GET  /membership             the membership with its history
 *   POST /membership/start       { tier, currency }: what the payment page needs; refused while one is running. The currency is
 *                                the visitor's country's (src/config/pay.ts of the site), and only that one or dollars
 *   POST /membership/cancel      it does not renew; everything stays until the month ends. /membership/resume takes it back
 *   POST /membership/stay        once per member, offered on the cancel screen: OFFER percent off the next payment, and it goes on
 *   POST /membership/change      { tier }: the plan it moves to at the next payment, up or down; its own plan = stay. Whop does not charge
 *                                a difference at once for this shop, and a membership stays in the currency it began in
 *   POST /membership/reading     { name, love }: uses the waiting reading (the two are kept after the first time)
 *   POST /membership/discount    the code for this member's checkout
 */
import { signedIn, type User } from "./auth.ts";
import { fail, json, limited, RATE_LIMITED, type Ctx } from "./http.ts";
import { COUNTRY_PAY } from "../../src/config/pay.ts";
import { langOf, orderReceived, shopNewOrder } from "./mails.ts";
import { tellMember } from "./membership-mails.ts";
import { orderTag } from "./store.ts";
import { whop, WhopError } from "./whop.ts";

export type Tier = "plus" | "premium";
/** The days of the paid month a reading falls due, the discount on other readings (percent). The prices: `tier_plans`. */
export const TIERS: Record<Tier, { days: number[]; discount: number }> = {
  plus: { days: [0, 14], discount: 15 },
  premium: { days: [0, 7, 14, 21], discount: 20 },
};
/** The members' reading in the catalogue (migration 0027). */
export const COMPASS = 900001;
export const LOVE = ["single", "together", "married", "complicated", "apart"] as const;

/** The cancel screen's one-time offer: percent off the next payment. */
export const OFFER = 20;

const DAY = 86400;
const nowS = () => Math.floor(Date.now() / 1000);
const seconds = (iso: unknown) => (typeof iso === "string" && !Number.isNaN(Date.parse(iso)) ? Math.floor(Date.parse(iso) / 1000) : null);
const tierOf = (v: unknown): Tier | null => (v === "plus" || v === "premium" ? v : null);

// ---------- Whop's plans ----------
// One per membership and currency (`tier_plans`, written by the site's sync job); a retired one still tells what its members have.
type Plan = { plan_id: string; tier: Tier; currency: string; price: number };
const planOf = (env: Env, tier: Tier, currency: string) =>
  env.DB.prepare("SELECT * FROM tier_plans WHERE tier = ? AND currency = ? AND retired_at IS NULL ORDER BY created_at DESC LIMIT 1").bind(tier, currency).first<Plan>();
const planAt = async (env: Env, plan: unknown) =>
  typeof plan === "string" && plan ? env.DB.prepare("SELECT * FROM tier_plans WHERE plan_id = ?").bind(plan).first<Plan>() : null;
export const tierOfPlan = async (env: Env, plan: unknown): Promise<Tier | null> => (await planAt(env, plan))?.tier ?? null;

type WhopMembership = {
  id: string; status: string; variant_id: string | null; scheduled_variant_id?: string | null; cancel_at_period_end?: boolean;
  current_period_start?: string | null; current_period_end?: string | null; metadata?: Record<string, unknown> | null; manage_url?: string | null;
  promo_code_id?: string | null; renewal_price?: { amount: string } | null;
};
type Row = {
  id: string; user_id: string | null; tier: Tier; currency: string; price: number | null; status: string; period_start: number | null; period_end: number | null;
  cancel_at_end: number; next_tier: Tier | null; profile: string | null; manage_url: string | null; next_credit_at: number | null; synced_at: number; created_at: number;
  offer_at: number | null; offer_start: number | null;
};
/** Still the member's: paid up, or waiting for a payment that failed. */
const LIVE = "('active', 'trialing', 'past_due')";
const isLive = (status: string) => status === "active" || status === "trialing" || status === "past_due";

const log = (env: Env, id: string, by: string, what: string, note: string | null = null) =>
  env.DB.prepare("INSERT INTO membership_log (membership_id, at, by, what, note) VALUES (?, ?, ?, ?, ?)").bind(id, nowS(), by, what, note);

/** Reads the membership from Whop and writes it here; null when it is not one of ours. `userId`: whose it is, when known. */
export async function syncMembership(env: Env, id: string, userId: string | null = null, now = nowS()): Promise<Row | null> {
  const m = await whop<WhopMembership>(env, "GET", `/memberships/${encodeURIComponent(id)}`);
  const old = await env.DB.prepare("SELECT * FROM memberships WHERE id = ?").bind(id).first<Row>();
  const plan = m ? await planAt(env, m.variant_id) : null, tier = plan?.tier;
  if (!m || !plan || !tier) {
    // one of ours that Whop no longer knows (or that sits on a plan that is not ours) gives nothing more
    if (old && isLive(old.status)) await env.DB.batch([...endOf(env, id, "gone", now), log(env, id, "whop", "ended", "gone")]);
    return null;
  }
  let start = seconds(m.current_period_start);
  // the month's start names its readings: a start moved by less than two days is still the same month
  if (old?.period_start && start !== null && Math.abs(start - old.period_start) < 2 * DAY) start = old.period_start;
  const then = await planAt(env, m.scheduled_variant_id), next = then?.tier ?? null;
  // the offer taken this month: Whop's own figure for the next payment
  const less = !then && m.promo_code_id && old?.offer_start && old.offer_start === start ? Number(m.renewal_price?.amount) || null : null;
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO memberships (id, user_id, tier, status, period_start, period_end, cancel_at_end, next_tier, manage_url, next_credit_at, synced_at, created_at, currency, price)
      VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?10, 0, ?9, ?9, ?11, ?12)
      ON CONFLICT (id) DO UPDATE SET user_id = COALESCE(memberships.user_id, excluded.user_id), tier = excluded.tier, status = excluded.status,
        period_start = excluded.period_start, period_end = excluded.period_end, cancel_at_end = excluded.cancel_at_end, next_tier = excluded.next_tier, manage_url = excluded.manage_url,
        currency = excluded.currency, price = excluded.price,
        next_credit_at = 0, synced_at = excluded.synced_at`)
      .bind(id, userId, tier, m.status, start, seconds(m.current_period_end), m.cancel_at_period_end ? 1 : 0, next, now, m.manage_url ?? null, plan.currency, less ?? (then ?? plan).price),
    ...(isLive(m.status) ? [] : endOf(env, id, m.status, now)),
    ...(!old ? [log(env, id, "whop", "started", tier)] : []),
    ...(old && old.tier !== tier ? [log(env, id, "whop", "plan", `${old.tier} > ${tier}`)] : []),
    ...(old && old.status !== m.status ? [log(env, id, "whop", "status", `${old.status} > ${m.status}`)] : []),
    ...(old?.period_start && old.period_start !== start ? [log(env, id, "whop", "renewed")] : []),
  ]);
  return env.DB.prepare("SELECT * FROM memberships WHERE id = ?").bind(id).first<Row>();
}

/** It is over: a reading still waiting goes with it, and what the member told of themselves is emptied. */
const endOf = (env: Env, id: string, status: string, now: number) => [
  env.DB.prepare("UPDATE memberships SET status = ?, next_credit_at = NULL, profile = NULL, next_tier = NULL, synced_at = ? WHERE id = ?").bind(status, now, id),
  env.DB.prepare("UPDATE credits SET status = 'ended' WHERE membership_id = ? AND status = 'ready'").bind(id),
];

// ---------- payments ----------
export type MembershipPayment = { id: string; membership_id?: string | null; variant_id?: string | null; billing_reason?: string | null };
/** Writes a payment of one of the two plans (webhook.ts has read it from Whop). The membership is read again with it. */
export async function recordMembershipPayment(env: Env, p: MembershipPayment, o: { userId: string | null; usd: number; refunded: number; amount: number; currency: string; paidAt: number }) {
  if (!p.membership_id) return;
  const now = nowS();
  await env.DB.prepare(`INSERT INTO membership_payments (id, membership_id, user_id, reason, usd, refunded, paid_at, updated_at, amount, currency) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
    ON CONFLICT (id) DO UPDATE SET user_id = COALESCE(membership_payments.user_id, excluded.user_id), refunded = excluded.refunded, updated_at = excluded.updated_at`)
    .bind(p.id, p.membership_id, o.userId, p.billing_reason ?? null, o.usd, o.refunded, o.paidAt, now, o.amount, o.currency).run();
  await refreshMembership(env, p.membership_id, o.userId);
}

// ---------- the readings a month gives ----------
/** A month counts once its own payment stands; the difference paid for an upgrade is not one. */
const PAID = `EXISTS (SELECT 1 FROM membership_payments p WHERE p.membership_id = m.id AND p.paid_at >= m.period_start - ${DAY} AND p.refunded < p.usd - 0.005 AND COALESCE(p.reason, '') <> 'variant_change')`;

/** Gives the readings of this month that have fallen due, and notes when to look again. Safe to run any number of times. */
export async function giveCredits(env: Env, m: Row, now = nowS()) {
  const start = m.period_start, end = m.period_end;
  const paid = start !== null && !!(await env.DB.prepare(`SELECT 1 FROM memberships m WHERE m.id = ? AND ${PAID}`).bind(m.id).first());
  if (!m.user_id || start === null || end === null || m.status !== "active" || end <= now || !paid) {
    await env.DB.batch([
      env.DB.prepare("UPDATE memberships SET next_credit_at = NULL WHERE id = ?").bind(m.id),
      // the month's money went back: its waiting reading too
      ...(start !== null && m.status === "active" && !paid ? [env.DB.prepare("UPDATE credits SET status = 'ended' WHERE membership_id = ? AND status = 'ready' AND id LIKE ?").bind(m.id, `${m.id}:${start}:%`)] : []),
    ]);
    return;
  }
  const slots = TIERS[m.tier].days.map((d) => ({ d, at: start + d * DAY })).filter((s) => s.at < end);
  const due = slots.filter((s) => s.at <= now), next = slots.find((s) => s.at > now);
  await env.DB.batch([
    ...due.map((s) => env.DB.prepare(`INSERT OR IGNORE INTO credits (id, user_id, membership_id, tier, status, given_at)
      SELECT ?1, ?2, ?3, ?4, CASE WHEN EXISTS (SELECT 1 FROM credits WHERE user_id = ?2 AND status = 'ready') THEN 'skipped' ELSE 'ready' END, ?5`)
      .bind(`${m.id}:${start}:${s.d}`, m.user_id, m.id, m.tier, now)),
    // written only while the membership is still as it was read
    env.DB.prepare("UPDATE memberships SET next_credit_at = ? WHERE id = ? AND synced_at = ?").bind(next?.at ?? null, m.id, m.synced_at),
  ]);
}

/** The minute cron: readings that fall due, and memberships to be read again (their month is over or about to be, or a day has gone by). */
export async function membershipsDue(env: Env, now = nowS()) {
  const { results } = await env.DB.prepare(`SELECT * FROM memberships WHERE next_credit_at <= ? AND status IN ${LIVE} LIMIT 50`).bind(now).all<Row>();
  for (const m of results) {
    await giveCredits(env, m, now).catch((e) => console.error("credits", e instanceof Error ? e.message : String(e)));
    await tellMember(env, m.id);
  }
  const again = await env.DB.prepare(`SELECT id FROM memberships WHERE status IN ${LIVE} AND (synced_at < ?1 - ${DAY} OR (period_end <= ?1 AND synced_at < ?1 - 600)) ORDER BY synced_at LIMIT 10`).bind(now).all<{ id: string }>();
  // renewing within a day and not told yet: read again first, so that one cancelled meanwhile gets no reminder
  const soon = await env.DB.prepare(`SELECT m.id FROM memberships m WHERE m.status = 'active' AND m.cancel_at_end = 0 AND m.user_id IS NOT NULL AND m.period_end > ?1 AND m.period_end <= ?1 + ${DAY}
    AND m.synced_at < ?1 - 600 AND NOT EXISTS (SELECT 1 FROM sent_mails s WHERE s.key = 'ms:soon:' || m.id || ':' || m.period_start) LIMIT 10`).bind(now).all<{ id: string }>();
  for (const id of new Set([...again.results, ...soon.results].map((r) => r.id))) {
    await refreshMembership(env, id, null, now).catch((e) => console.error("membership sync", e instanceof Error ? e.message : String(e)));
  }
}

/** Read again from Whop, what is due given at once, and the member told what is new (membership-mails.ts). */
export async function refreshMembership(env: Env, id: string, userId: string | null = null, now = nowS()) {
  const m = await syncMembership(env, id, userId, now);
  if (m) await giveCredits(env, m, now);
  await tellMember(env, id, now);
}

// ---------- the member's side ----------
export const membershipQuery = (db: D1Database, userId: string) =>
  db.prepare(`SELECT m.*, EXISTS (SELECT 1 FROM credits c WHERE c.user_id = m.user_id AND c.status = 'ready') AS ready,
    EXISTS (SELECT 1 FROM memberships o WHERE o.user_id = m.user_id AND o.offer_at IS NOT NULL) AS offered
    FROM memberships m WHERE m.user_id = ? AND m.status IN ${LIVE} ORDER BY m.status = 'active' DESC, m.created_at DESC LIMIT 1`).bind(userId);
type Live = Row & { ready: number; offered: number };
const liveOf = (c: Ctx, userId: string) => membershipQuery(c.env.DB, userId).first<Live>();

/** Has its benefits now: the month is paid (a renewal being charged has an hour to come through). */
const holds = (m: Live | null, now = nowS()): m is Live => !!m && m.status === "active" && (m.period_end ?? 0) > now - 3600;

/** What the pages show of it; null without one. `next`: when the next reading comes, once the waiting one is used. */
export function membershipFrom(m: Live | undefined | null, now = nowS()) {
  if (!m) return null;
  const offer = holds(m, now) && !m.offered && !m.cancel_at_end && !m.next_tier && m.price ? { percent: OFFER, price: Math.round(m.price * (100 - OFFER)) / 100 } : null;
  const next = (m.next_credit_at ?? 0) > now ? m.next_credit_at : m.cancel_at_end ? null : m.period_end;
  return {
    // `price`: what the next payment takes, in the membership's own currency
    tier: m.tier, currency: m.currency, price: m.price, status: m.status, start: m.period_start, until: m.period_end, cancel: !!m.cancel_at_end, nextTier: m.next_tier, manage: m.status === "past_due" ? m.manage_url : null,
    ready: !!m.ready && holds(m, now), next, discount: holds(m, now) ? TIERS[m.tier].discount : 0, profile: m.profile ? JSON.parse(m.profile) : null, offer,
  };
}

async function answer(c: Ctx, u: User) {
  const m = await liveOf(c, u.id);
  const [credits, payments] = await c.env.DB.batch([
    c.env.DB.prepare("SELECT status, given_at AS at, used_at AS used, order_id AS \"order\" FROM credits WHERE user_id = ? ORDER BY given_at DESC, id DESC LIMIT 60").bind(u.id),
    c.env.DB.prepare("SELECT id, COALESCE(amount, usd) AS amount, currency, refunded, reason, paid_at AS at FROM membership_payments WHERE user_id = ? ORDER BY paid_at DESC LIMIT 60").bind(u.id),
  ]);
  return json({ membership: membershipFrom(m), credits: credits.results, payments: payments.results });
}

export const getMembership = signedIn((c, u) => answer(c, u));

export const startMembership = signedIn(async (c, u, b) => {
  const tier = tierOf(b.tier);
  // the page asks for the currency it showed; another country's cheaper one is not given
  const mine = COUNTRY_PAY[String((c.req.cf as { country?: string } | undefined)?.country)] ?? "USD";
  const plan = tier && ((b.currency === mine ? await planOf(c.env, tier, mine) : null) ?? (await planOf(c.env, tier, "USD")));
  if (!tier) return fail("BAD_REQUEST", "Choose a membership.", 400);
  if (!plan) return fail("CLOSED", "Memberships are not open yet.", 503);
  if (await liveOf(c, u.id)) return fail("ALREADY_MEMBER", "A membership is already running.", 409);
  return json({ plan: plan.plan_id, member: await orderTag(c, u.id), price: plan.price, currency: plan.currency });
});

/** Changes the membership at Whop, then reads it back. */
async function atWhop(c: Ctx, u: User, m: Live, what: string, change: () => Promise<unknown>, note: string | null = null) {
  try {
    await change();
  } catch (e) {
    console.error("membership", what, e instanceof Error ? e.message : String(e));
    // Whop's own refusal (a card that wants the owner's approval, a payment declined) is told apart from an outage
    return e instanceof WhopError && e.status < 500 && e.status !== 429
      ? fail("REFUSED", "This change was not accepted.", 409)
      : fail("TRY_LATER", "The payment service did not answer.", 502);
  }
  await log(c.env, m.id, "member", what, note).run();
  await refreshMembership(c.env, m.id).catch((e) => console.error("membership sync", e instanceof Error ? e.message : String(e)));
  return answer(c, u);
}

const renewal = (what: "cancel" | "resume") => signedIn(async (c, u) => {
  if (await limited(c, "membership", 6)) return RATE_LIMITED();
  const m = await liveOf(c, u.id);
  if (!m) return fail("NO_MEMBERSHIP", "No membership is running.", 404);
  return atWhop(c, u, m, what, () => whop(c.env, "PATCH", `/memberships/${m.id}`, { cancel_at_period_end: what === "cancel" }));
});
export const cancelMembership = renewal("cancel");
export const resumeMembership = renewal("resume");

/** Stays for the offer: a single-use code put on the membership at Whop. Taken once, whatever is tapped twice. */
export const stayMember = signedIn(async (c, u) => {
  if (await limited(c, "membership", 6)) return RATE_LIMITED();
  const m = await liveOf(c, u.id), now = nowS();
  if (!membershipFrom(m, now)?.offer) return fail("NO_OFFER", "There is no offer now.", 409);
  const mine = await c.env.DB.prepare(`UPDATE memberships SET offer_at = ?1, offer_start = period_start WHERE id = ?2
    AND NOT EXISTS (SELECT 1 FROM memberships o WHERE o.user_id = ?3 AND o.offer_at IS NOT NULL)`).bind(now, m!.id, u.id).run();
  if (!mine.meta.changes) return fail("NO_OFFER", "There is no offer now.", 409);
  let applied = false;
  const res = await atWhop(c, u, m!, "stay", async () => {
    const code = `S${crypto.randomUUID().replace(/-/g, "").slice(0, 15)}`.toUpperCase();
    await whop(c.env, "POST", "/promo_codes", {
      code, promo_type: "percentage", amount_off: OFFER, base_currency: "usd", stock: 1, unlimited_stock: false,
      promo_duration_months: 1, one_per_customer: true, new_users_only: false, expires_at: new Date((now + DAY) * 1000).toISOString(),
    });
    await whop(c.env, "POST", `/memberships/${m!.id}/apply_promo_code`, { promo_code: code });
    applied = true;
  }, String(OFFER));
  // not given: it can be asked for again
  if (!applied) await c.env.DB.prepare("UPDATE memberships SET offer_at = NULL, offer_start = NULL WHERE id = ?").bind(m!.id).run();
  return res;
});

export const changeMembership = signedIn(async (c, u, b) => {
  if (await limited(c, "membership", 6)) return RATE_LIMITED();
  const to = tierOf(b.tier);
  const m = await liveOf(c, u.id);
  if (!to) return fail("BAD_REQUEST", "Choose a membership.", 400);
  if (!holds(m)) return fail("NO_MEMBERSHIP", "No membership is running.", 404);
  if (m.cancel_at_end) return fail("CANCELLED", "Take the cancellation back first.", 409);
  if (to === (m.next_tier ?? m.tier)) return answer(c, u);
  const plan = to === m.tier ? null : await planOf(c.env, to, m.currency);
  if (to !== m.tier && !plan) return fail("CLOSED", "This membership is not open now.", 503);
  // null takes a planned move back
  return atWhop(c, u, m, "change", () => whop(c.env, "PATCH", `/memberships/${m.id}`, { scheduled_variant_id: plan?.plan_id ?? null }), to);
});

/** The waiting reading becomes an order, both in one step: neither can happen without the other, nor twice. */
export const askReading = signedIn(async (c, u, b) => {
  if (await limited(c, "membership", 6)) return RATE_LIMITED();
  const m = await liveOf(c, u.id);
  if (!holds(m)) return fail("NO_MEMBERSHIP", "No membership is running.", 404);
  const kept = m.profile ? (JSON.parse(m.profile) as { name: string; love: string }) : null;
  const name = typeof b.name === "string" && b.name.trim() ? b.name.trim().slice(0, 80) : kept?.name;
  const love = LOVE.find((l) => l === (b.love ?? kept?.love));
  if (!name || !love) return fail("BAD_REQUEST", "Name and relationship are needed.", 400);
  const now = nowS();
  const id = `cr_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const lines = [{ id: COMPASS, qty: 1 }];
  const details = [{ name, birth: u.birth_date, ...(u.country ? { country: u.country } : {}), love }];
  const res = await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE credits SET status = 'used', used_at = ?1, order_id = ?2
      WHERE id = (SELECT id FROM credits WHERE user_id = ?3 AND status = 'ready' ORDER BY given_at LIMIT 1) AND status = 'ready'`).bind(now, id, u.id),
    c.env.DB.prepare(`INSERT INTO orders (id, user_id, email, status, currency, total, usd_total, lines, lang, paid_at, updated_at, details, method, tier)
      SELECT ?1, ?2, ?3, 'paid', 'usd', 0, 0, ?4, ?5, ?6, ?6, ?7, 'credit', ?8 WHERE EXISTS (SELECT 1 FROM credits WHERE order_id = ?1)`)
      .bind(id, u.id, u.email, JSON.stringify(lines), u.contact_lang ?? u.lang, now, JSON.stringify(details), m.tier),
    c.env.DB.prepare("UPDATE memberships SET profile = ? WHERE id = ?").bind(JSON.stringify({ name, love }), m.id),
  ]);
  if (!res[0].meta.changes) return fail("NO_READING", "No reading is waiting.", 409);
  const facts = { id, email: u.email, lang: langOf(u.contact_lang ?? u.lang), member: true, lines, paidAt: now };
  c.ctx.waitUntil(Promise.allSettled([
    orderReceived(c, facts),
    shopNewOrder(c, { ...facts, name, charged: 0, currency: "usd", usd: 0, method: "credit", promo: null, details, tier: m.tier }),
  ]));
  return json({ order: id, membership: membershipFrom(await liveOf(c, u.id)) });
});

const CODE_DAYS = 2;
/** The member's price at checkout: a code only they were given, good once. An unused one is given again. */
export const memberDiscount = signedIn(async (c, u) => {
  if (await limited(c, "member-code", 20)) return RATE_LIMITED();
  const m = await liveOf(c, u.id);
  if (!holds(m)) return fail("NO_MEMBERSHIP", "No membership is running.", 404);
  const percent = TIERS[m.tier].discount, now = nowS();
  const have = await c.env.DB.prepare("SELECT code, percent FROM member_codes WHERE user_id = ? AND used_at IS NULL AND percent = ? AND expires_at > ? ORDER BY expires_at DESC LIMIT 1")
    .bind(u.id, percent, now + 3600).first<{ code: string; percent: number }>();
  if (have) return json(have);
  const code = `M${crypto.randomUUID().replace(/-/g, "").slice(0, 15)}`.toUpperCase();
  const expires = now + CODE_DAYS * DAY;
  const p = await whop<{ id: string }>(c.env, "POST", "/promo_codes", {
    code, promo_type: "percentage", amount_off: percent, base_currency: "usd", stock: 1, unlimited_stock: false,
    promo_duration_months: 1, one_per_customer: true, new_users_only: false, expires_at: new Date(expires * 1000).toISOString(),
  });
  await c.env.DB.prepare("INSERT INTO member_codes (whop_id, user_id, code, percent, expires_at) VALUES (?, ?, ?, ?, ?)").bind(p!.id, u.id, code, percent, expires).run();
  return json({ code, percent });
});

/** Before the account is deleted: nothing may be charged for it any more. Throws when Whop does not do it. */
export async function stopMemberships(env: Env, userId: string) {
  const { results } = await env.DB.prepare(`SELECT id FROM memberships WHERE user_id = ? AND status IN ${LIVE}`).bind(userId).all<{ id: string }>();
  for (const { id } of results) {
    try {
      await whop(env, "POST", `/memberships/${id}/cancel`, { reason: "Account deleted" });
    } catch (e) {
      // refused because it had already ended there: nothing to stop
      const m = await syncMembership(env, id);
      if (m && isLive(m.status)) throw e;
    }
    await env.DB.batch([...endOf(env, id, "canceled", nowS()), log(env, id, "member", "ended", "account deleted")]);
  }
}
