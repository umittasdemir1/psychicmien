/**
 * Notifications on the phone or computer (Web Push; tables push_*, migration 0019). A browser that allowed them is a row
 * in push_subs, with what it wants, each its own switch: sales, coupons, news, (a member's) orders, a sign's daily horoscope at 07:30 where the visitor
 * lives, and, while a member is signed in there, news of their own orders and coupons.
 *
 * Sent by the minute cron (sendDue): what was written in the panel (push_campaigns: WizyClub mode → Bildirimler) and
 * the automatic ones switched on there (push_auto). A batch is claimed before it is sent, so a run that dies or two that
 * overlap never send the same notification twice; a device the push service no longer knows is deleted.
 */
import { currentUser, langIn } from "./auth.ts";
import { body, fail, json, limited, RATE_LIMITED, type Ctx } from "./http.ts";
import type { Lang } from "./mails.ts";
import { AUTO, dailyWords, type DayWords, lastWords, saleWords, SIGN_IDS, type Texts } from "./push-words.ts";
import { goodDevice, push, type PushMessage, type Vapid } from "./webpush.ts";

export type SubRow = { id: number; endpoint: string; p256dh: string; auth: string; lang: Lang; tz: string; sign: string | null; user_id: string | null };
/** The language a device is written to in: a member's own (the one in their profile, else the site's), a guest's the site's. */
const LANG = "COALESCE((SELECT COALESCE(m.contact_lang, m.lang) FROM users m WHERE m.id = s.user_id), s.lang)";
const COLS = `s.id, s.user_id, s.endpoint, s.p256dh, s.auth, ${LANG} AS lang, s.tz, s.sign`;
/** At most this many notifications of one kind in one run of the cron (a minute). */
const BATCH = 500;
/** An automatic notification is sent within this long of what it tells, or not at all. */
const FRESH = 2 * 3600;
const nowS = () => Math.floor(Date.now() / 1000);

const vapid = (env: Env): Vapid => ({ publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY, subject: env.SITE_ORIGIN });

// ---------- the visitor's choices ----------

const goodZone = (v: unknown) => {
  if (typeof v !== "string" || v.length > 60) return "UTC";
  try { new Intl.DateTimeFormat("en", { timeZone: v }); return v; } catch { return "UTC"; }
};

/** How far a time zone's clock is from UTC at `t`, in seconds. */
const offset = (tz: string, t: number) => {
  const wall = new Intl.DateTimeFormat("sv-SE", { timeZone: tz, dateStyle: "short", timeStyle: "medium" }).format(new Date(t * 1000));
  return Date.parse(`${wall.replace(" ", "T")}Z`) / 1000 - t;
};

/** The next 07:30 in a time zone after `now` (Unix seconds). */
export function nextMorning(tz: string, now: number, hour = 7.5): number {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
    .formatToParts(new Date(now * 1000)).map((p) => [p.type, Number(p.value)]));
  const passed = parts.hour * 3600 + parts.minute * 60 + parts.second;
  const wait = hour * 3600 - passed;
  return now + (wait > 0 ? wait : wait + 86400);
}

const KINDS = ["sales", "coupons", "news", "orders"] as const;
type Choices = Record<(typeof KINDS)[number], boolean>;
const choices = (r: (Record<(typeof KINDS)[number], number> & { sign: string | null }) | null) =>
  (r ? { on: true, ...Object.fromEntries(KINDS.map((k) => [k, !!r[k]])), sign: r.sign } : { on: false });

/** POST /push/subscribe { sub, lang, tz, sales, coupons, news, orders, sign }: this browser's row, made or changed. The member signed in at
 * this moment (or nobody) is written on it. */
export async function subscribePush(c: Ctx) {
  if (await limited(c, "push", 20)) return RATE_LIMITED();
  const b = await body(c);
  const d = goodDevice(b.sub);
  if (!d) return fail("BAD_DEVICE", "This browser cannot be reached.", 400);
  const now = nowS();
  const user = await currentUser(c);
  const tz = goodZone(b.tz);
  const sign = typeof b.sign === "string" && SIGN_IDS.includes(b.sign) ? b.sign : null;
  // a page from before the separate switches sends `offers` for the first three
  const want = Object.fromEntries(KINDS.map((k) => [k, (b[k] ?? (k === "orders" ? true : b.offers)) !== false])) as Choices;
  await c.env.DB.prepare(
    `INSERT INTO push_subs (endpoint, p256dh, auth, user_id, lang, tz, offers, sign, next_daily, created_at, updated_at, sales, coupons, news, orders)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?10, ?11, ?12, ?13, ?14)
     ON CONFLICT (endpoint) DO UPDATE SET p256dh = ?2, auth = ?3, user_id = ?4, lang = ?5, tz = ?6, offers = ?7, sign = ?8, sales = ?11, coupons = ?12, news = ?13, orders = ?14,
       next_daily = CASE WHEN ?8 IS NULL THEN NULL WHEN push_subs.next_daily IS NOT NULL AND push_subs.tz = ?6 THEN push_subs.next_daily ELSE ?9 END, updated_at = ?10`,
  ).bind(d.endpoint, d.p256dh, d.auth, user?.id ?? null, langIn(b.lang), tz, want.sales || want.coupons || want.news ? 1 : 0, sign, sign ? nextMorning(tz, now) : null, now, ...KINDS.map((k) => (want[k] ? 1 : 0))).run();
  // the browser gave this device a new address: the old one is forgotten
  if (typeof b.old === "string" && b.old !== d.endpoint) await c.env.DB.prepare("DELETE FROM push_subs WHERE endpoint = ?").bind(b.old).run();
  return json({ on: true, ...want, sign });
}

/** POST /push/state { endpoint }: what this browser chose. */
export async function pushState(c: Ctx) {
  const { endpoint } = await body(c);
  if (typeof endpoint !== "string") return json({ on: false });
  return json(choices(await c.env.DB.prepare("SELECT sales, coupons, news, orders, sign FROM push_subs WHERE endpoint = ?").bind(endpoint).first()));
}

/** POST /push/unsubscribe { endpoint } */
export async function unsubscribePush(c: Ctx) {
  const { endpoint } = await body(c);
  if (typeof endpoint === "string") await c.env.DB.prepare("DELETE FROM push_subs WHERE endpoint = ?").bind(endpoint).run();
  return json({ on: false });
}

/** The automatic ones counted by day (push_counts); their notifications carry the kind as their id. */
const COUNTED = ["daily", "ready", "refund", "coupon", "last", "credit"];
const count = (env: Env, kind: string, col: "sent" | "opened", n: number, now = nowS()) =>
  env.DB.prepare(`INSERT INTO push_counts (day, kind, ${col}) VALUES (?1, ?2, ?3) ON CONFLICT (day, kind) DO UPDATE SET ${col} = ${col} + ?3`)
    .bind(new Date(now * 1000).toISOString().slice(0, 10), kind, n).run();

/** POST /push/open { id }: a notification was tapped (only the count is kept): a panel one by its number, an automatic one by its kind. */
export async function pushOpened(c: Ctx) {
  if (await limited(c, "push-open", 20)) return RATE_LIMITED();
  const { id } = await body(c);
  if (Number.isInteger(id)) await c.env.DB.prepare("UPDATE push_campaigns SET opened = opened + 1 WHERE id = ? AND opened < sent").bind(id as number).run();
  else if (typeof id === "string" && COUNTED.includes(id)) await count(c.env, id, "opened", 1);
  return json({ ok: true });
}

// ---------- sending ----------

type Send = typeof push;
/** Sends to many devices, a few at a time; the ones that no longer exist are deleted. */
async function deliver<S extends SubRow>(env: Env, subs: S[], make: (s: S) => PushMessage | null, o: { ttl?: number; urgent?: boolean }, send: Send) {
  const keys = vapid(env), auth = new Map<string, Promise<string>>();
  const gone: number[] = [];
  let sent = 0, failed = 0, at = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let s = subs[at++]; s; s = subs[at++]) {
      const m = make(s);
      if (!m) continue;
      const r = await send(s, { ...m, lang: s.lang }, keys, { ...o, auth });
      if (r === "ok") sent++;
      else { failed++; if (r === "gone") gone.push(s.id); }
    }
  }));
  for (let i = 0; i < gone.length; i += 50) {
    const part = gone.slice(i, i + 50);
    await env.DB.prepare(`DELETE FROM push_subs WHERE id IN (${part.map(() => "?").join(",")})`).bind(...part).run();
  }
  return { sent, failed };
}

const page = (lang: string, path: string) => `/${lang}/${path}`;

/** Who a panel notification goes to, as SQL on push_subs s. The panel counts with the same words (its src/lib/wizy/push.ts). */
const AUDIENCE: Record<string, string> = {
  all: "1",
  members: "s.user_id IS NOT NULL",
  guests: "s.user_id IS NULL",
  buyers: "EXISTS (SELECT 1 FROM orders o WHERE o.user_id = s.user_id)",
  test: "s.user_id = ?3",
};
/** The switch a panel notification goes by; a test goes to the owner's devices whatever they chose. */
const wants = (k: { kind: string; audience: string }) => (k.audience === "test" ? "1" : `s.${k.kind === "sale" ? "sales" : k.kind === "coupon" ? "coupons" : "news"} = 1`);

type Off = { type: string; amount: number };
/** An offer with the moments it opens and ends. */
type Offer = Off & { opens: number; ends: number | null };
/** The pictures of a discount, written as in "My coupons" (the site's src/pages/push/off/): the large one, and the small
 * one a closed notification shows. None for an uneven amount. */
export function offPicture(off: Off | null | undefined, lang: string): Pick<PushMessage, "image" | "icon"> {
  if (off?.type !== "percent" || !Number.isInteger(off.amount) || off.amount < 1 || off.amount > 100) return {};
  const name = `/push/off/p${off.amount}${lang === "tr" ? "-tr" : ""}`;
  return { image: `${name}.png`, icon: `${name}-s.png` };
}

/** What a sale's or coupon's notification from the panel takes off: the sale running at `now`, or the code in its link. Null:
 * that offer is over, so the notification does not go out; undefined: it is about something else. */
async function offOf(env: Env, k: Campaign, now: number): Promise<Offer | null | undefined> {
  if (k.kind === "sale") {
    return env.DB.prepare("SELECT type, amount, starts_at AS opens, ends_at AS ends FROM sales WHERE product_id IS NULL AND starts_at <= ?1 AND stopped_at IS NULL AND (ends_at IS NULL OR ends_at >= ?1) ORDER BY starts_at DESC LIMIT 1")
      .bind(now).first<Offer>();
  }
  const code = k.kind === "coupon" ? k.path.split("?code=")[1] : null;
  if (!code) return undefined;
  return env.DB.prepare("SELECT type, amount, created_at AS opens, expires_at AS ends FROM campaigns WHERE code = ?1 AND audience = 'public' AND archived_at IS NULL AND (expires_at IS NULL OR expires_at >= ?2) ORDER BY id DESC LIMIT 1")
    .bind(code, now).first<Offer>();
}

type Campaign = { id: number; kind: string; texts: string; path: string; audience: string; lang: string | null; test_user: string | null; cursor: number; send_at: number; created_at: number };
const FIELDS = "id, kind, texts, path, audience, lang, test_user, cursor, send_at, created_at";

/** Its next devices after `cursor`, in one time zone or all. */
const nextSubs = async (env: Env, k: Campaign, cursor: number, tz: string | null) => {
  const where = AUDIENCE[k.audience];
  // every statement binds the same four, so an unused one is named harmlessly
  return where ? (await env.DB.prepare(`SELECT ${COLS} FROM push_subs s WHERE s.id > ?1 AND (?2 IS NULL OR ${LANG} = ?2) AND (?3 IS NULL OR 1) AND (?4 IS NULL OR s.tz = ?4) AND ${wants(k)} AND ${where} ORDER BY s.id LIMIT ${BATCH}`)
    .bind(cursor, k.lang, k.test_user, tz).all<SubRow>()).results : [];
};
async function deliverCampaign(env: Env, k: Campaign, subs: SubRow[], off: Off | undefined, send: Send) {
  let texts: Texts;
  try { texts = JSON.parse(k.texts) as Texts; } catch { texts = {}; }
  const r = await deliver(env, subs, (s) => {
    const t = texts[s.lang] ?? texts.en;
    return t ? { ...t, url: page(s.lang, k.path), ...offPicture(off, s.lang), tag: `c${k.id}`, id: k.id, ...(s.user_id && { note: `c${k.id}` }), ...((k.audience === "all" || k.audience === "guests") && !s.user_id && { keep: k.kind }) } : null;
  }, { ttl: 86400 }, send);
  await env.DB.prepare("UPDATE push_campaigns SET sent = sent + ?, failed = failed + ? WHERE id = ?").bind(r.sent, r.failed, k.id).run();
}
/** Its offer is over: what is left does not go out. */
const over = (env: Env, k: Campaign) =>
  env.DB.prepare("UPDATE push_campaigns SET status = CASE WHEN sent > 0 THEN 'sent' ELSE 'expired' END WHERE id = ? AND status = 'scheduled'").bind(k.id).run();

async function sendCampaigns(env: Env, now: number, send: Send) {
  const { results } = await env.DB.prepare(`SELECT ${FIELDS} FROM push_campaigns WHERE status = 'scheduled' AND local = 0 AND send_at <= ? ORDER BY send_at LIMIT 3`)
    .bind(now).all<Campaign>();
  for (const k of results) {
    const off = await offOf(env, k, now);
    if (off === null) { await over(env, k); continue; }
    const subs = await nextSubs(env, k, k.cursor, null);
    const claim = await env.DB.prepare("UPDATE push_campaigns SET cursor = ?, status = ? WHERE id = ? AND cursor = ? AND status = 'scheduled'")
      .bind(subs.at(-1)?.id ?? k.cursor, subs.length < BATCH ? "sent" : "scheduled", k.id, k.cursor).run();
    if (claim.meta.changes && subs.length) await deliverCampaign(env, k, subs, off, send);
  }
}

const HOME = "Europe/Istanbul";
/** The first zone's clock is this far ahead of Türkiye's (UTC+14). */
const AHEAD = 11 * 3600;
/** The ones at everybody's own clock: each time zone when its clock shows what Türkiye's shows at send_at. A zone where
 * that has passed already, or comes before the offer opens, gets it at the same clock the next day; one where the offer
 * is over by then does not get it. */
async function sendLocal(env: Env, now: number, send: Send) {
  const { results } = await env.DB.prepare(`SELECT ${FIELDS} FROM push_campaigns WHERE status = 'scheduled' AND local = 1 AND send_at <= ? ORDER BY send_at LIMIT 10`)
    .bind(now + AHEAD).all<Campaign>();
  for (const k of results) {
    const off = await offOf(env, k, k.send_at);
    if (off === null) { await over(env, k); continue; }
    const zones = (await env.DB.prepare("SELECT z.tz, COALESCE(p.cursor, 0) AS cursor, COALESCE(p.done, 0) AS done FROM (SELECT DISTINCT tz FROM push_subs) z LEFT JOIN push_zones p ON p.campaign = ? AND p.tz = z.tz")
      .bind(k.id).all<{ tz: string; cursor: number; done: number }>()).results;
    const from = Math.max(k.created_at - 3600, off?.opens ?? 0);
    let waiting = now < k.send_at;
    for (const z of zones) {
      if (z.done) continue;
      let due = k.send_at + offset(HOME, k.send_at) - offset(z.tz, k.send_at);
      while (due < from) due += 86400;
      if (off?.ends && due >= off.ends) continue;
      if (due > now) { waiting = true; continue; }
      // hours late (the sender was off): this zone is skipped
      const subs = now - due < 3 * 3600 ? await nextSubs(env, k, z.cursor, z.tz) : [];
      const more = subs.length === BATCH;
      if (more) waiting = true;
      const claim = await env.DB.prepare("INSERT INTO push_zones (campaign, tz, cursor, done) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (campaign, tz) DO UPDATE SET cursor = ?3, done = ?4 WHERE push_zones.cursor = ?5 AND push_zones.done = 0")
        .bind(k.id, z.tz, subs.at(-1)?.id ?? z.cursor, more ? 0 : 1, z.cursor).run();
      if (claim.meta.changes && subs.length) await deliverCampaign(env, k, subs, off, send);
    }
    if (!waiting) await env.DB.prepare("UPDATE push_campaigns SET status = 'sent' WHERE id = ? AND status = 'scheduled'").bind(k.id).run();
  }
}

/** When an offer's last day is told: the last 11:00 in Türkiye at least three hours before its end. */
export function lastCall(ends: number): number {
  const tr = 3 * 3600;
  const at = Math.floor((ends + tr) / 86400) * 86400 - tr + 11 * 3600;
  return at > ends - 3 * 3600 ? at - 86400 : at;
}
/** The "last day" of the running sale, and of public coupons a notification told about (to the same people), as
 * campaigns at everybody's own 11:00. They stand in the panel's list half a day before, where they can be cancelled. Not
 * for an offer told less than a day before. */
async function planLast(env: Env, now: number) {
  const plan = async (key: string, ends: number, told: number, kind: string, texts: Texts, path: string, audience: string, lang: string | null) => {
    const at = lastCall(ends);
    if (now < at - 12 * 3600 || now > at || told > at - 86400) return;
    if (!(await env.DB.prepare("INSERT OR IGNORE INTO push_sent (key, at) VALUES (?, ?)").bind(`last:${key}:${ends}`, now).run()).meta.changes) return;
    await env.DB.prepare("INSERT INTO push_campaigns (kind, texts, path, audience, lang, send_at, created_at, local, auto) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'last')")
      .bind(kind, JSON.stringify(texts), path, audience, lang, at, now).run();
  };
  const s = await env.DB.prepare("SELECT id, type, amount, starts_at, ends_at FROM sales WHERE product_id IS NULL AND starts_at <= ?1 AND stopped_at IS NULL AND (ends_at IS NULL OR ends_at >= ?1) ORDER BY starts_at DESC LIMIT 1")
    .bind(now).first<Off & { id: number; starts_at: number; ends_at: number | null }>();
  if (s?.ends_at) await plan(`sale:${s.id}`, s.ends_at, s.starts_at, "sale", lastWords(s.type, s.amount), "readings/", "all", null);
  const { results } = await env.DB.prepare(`SELECT g.id, g.code, g.type, g.amount, g.expires_at, k.audience, k.lang, MAX(k.send_at) AS told
    FROM campaigns g JOIN push_campaigns k ON k.kind = 'coupon' AND k.path = 'readings/?code=' || g.code AND k.status = 'sent' AND k.audience <> 'test' AND k.auto IS NULL
    WHERE g.audience = 'public' AND g.archived_at IS NULL AND g.expires_at > ?1 AND g.expires_at < ?1 + 172800 GROUP BY g.id`)
    .bind(now).all<Off & { id: number; code: string; expires_at: number; audience: string; lang: string | null; told: number }>();
  for (const g of results) await plan(`code:${g.id}`, g.expires_at, g.told, "coupon", lastWords(g.type, g.amount, g.code), `readings/?code=${g.code}`, g.audience, g.lang);
}

/** The day's notification for every sign, as the site publishes them (/push/horoscope-{lang}.json). */
async function horoscopes(env: Env, lang: string): Promise<Record<string, Record<string, DayWords>>> {
  try {
    const r = await fetch(`${env.SITE_ORIGIN}/push/horoscope-${lang}.json`, { signal: AbortSignal.timeout(10_000) });
    return r.ok ? await r.json() : {};
  } catch { return {}; }
}

type DailyRow = SubRow & { due: number; name: string | null };
async function sendDaily(env: Env, now: number, send: Send) {
  const { results } = await env.DB.prepare(`SELECT ${COLS}, s.next_daily AS due, u.first_name AS name FROM push_subs s LEFT JOIN users u ON u.id = s.user_id WHERE s.next_daily <= ? AND s.sign IS NOT NULL ORDER BY s.next_daily LIMIT ${BATCH}`)
    .bind(now).all<DailyRow>();
  if (!results.length) return;
  const mine: DailyRow[] = [];
  for (let i = 0; i < results.length; i += 50) {
    const part = results.slice(i, i + 50);
    const done = await env.DB.batch(part.map((s) => env.DB.prepare("UPDATE push_subs SET next_daily = ? WHERE id = ? AND next_daily = ?").bind(nextMorning(s.tz, now), s.id, s.due)));
    // hours late (the sender was off): today's is skipped, tomorrow's comes on time
    part.forEach((s, n) => { if (done[n].meta.changes && now - s.due < 3 * 3600) mine.push(s); });
  }
  const texts = new Map(await Promise.all([...new Set(mine.map((s) => s.lang))].map(async (l) => [l, await horoscopes(env, l)] as const)));
  // what a member is told also stands in their bell (notes.ts), the latest one only
  const told = new Map<string, D1PreparedStatement>();
  const r = await deliver(env, mine, (s) => {
    const day = new Intl.DateTimeFormat("sv-SE", { timeZone: s.tz }).format(new Date(now * 1000));
    const line = texts.get(s.lang)?.[day]?.[s.sign!];
    if (!line) return null;
    const w = dailyWords(s.lang, s.sign!, line, s.name);
    if (s.user_id) told.set(s.user_id, env.DB.prepare("INSERT INTO daily_notes (user_id, sign, title, body, at) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT (user_id) DO UPDATE SET sign = ?2, title = ?3, body = ?4, at = ?5").bind(s.user_id, s.sign, w.title, w.body, now));
    return { ...w, url: page(s.lang, `horoscope/${s.sign}/`), icon: `/push/sign/${s.sign}.png`, tag: "daily", id: "daily", ...(s.user_id ? { note: `daily:${now}` } : { keep: "daily" }) };
  }, { ttl: 10 * 3600 }, send);
  if (r.sent) await count(env, "daily", "sent", r.sent, now);
  const rows = [...told.values()];
  for (let i = 0; i < rows.length; i += 50) await env.DB.batch(rows.slice(i, i + 50));
}

/** Something that happened to a member just now, told on their devices, once. */
async function sendNews(env: Env, kind: keyof typeof AUTO, rows: ({ key: string; user_id: string } & Partial<Off>)[], path: string, now: number, send: Send) {
  const mine = kind === "coupon" || kind === "last"; // else about an order, or a membership's reading
  const ms = kind === "credit" || kind === "skipped"; // one switch in the panel, counted together
  for (const r of rows) {
    const first = await env.DB.prepare("INSERT OR IGNORE INTO push_sent (key, at) VALUES (?, ?)").bind(`${kind}:${r.key}`, now).run();
    if (!first.meta.changes) continue;
    const { results } = await env.DB.prepare(`SELECT ${COLS} FROM push_subs s WHERE s.user_id = ? AND s.${mine ? "coupons" : "orders"} = 1 LIMIT 20`).bind(r.user_id).all<SubRow>();
    const off = r.type && r.amount ? { type: r.type, amount: r.amount } : null;
    const { sent } = await deliver(env, results, (s) => ({ ...AUTO[kind][s.lang], ...offPicture(off, s.lang), url: page(s.lang, path + (mine || ms ? "" : `?id=${encodeURIComponent(r.key)}`)), tag: `${kind}:${r.key}`, id: ms ? "credit" : kind, note: mine ? `coupon:${r.key.slice(0, r.key.lastIndexOf(":"))}` : `${kind}:${r.key}` }),
      { ttl: 3 * 86400, urgent: !mine }, send);
    if (sent) await count(env, ms ? "credit" : kind, "sent", sent, now);
  }
}

/** The minute cron. `send` is replaced in tests. */
export async function sendDue(env: Env, now = nowS(), send: Send = push) {
  if (!env.VAPID_PRIVATE_KEY) return;
  const step = (name: string, p: Promise<unknown>) => p.catch((e) => console.error("push", name, e instanceof Error ? e.message : String(e)));
  const auto = new Set((await env.DB.prepare("SELECT kind FROM push_auto WHERE is_on = 1").all<{ kind: string }>()).results.map((r) => r.kind));
  const since = now - FRESH;
  // only what concerns somebody with a device: most minutes these find nothing
  const has = (col: string) => `EXISTS (SELECT 1 FROM push_subs s WHERE s.user_id = ${col})`;
  if (auto.has("ready")) await step("ready", env.DB.prepare(`SELECT o.id AS key, o.user_id FROM orders o WHERE o.delivered_at > ? AND ${has("o.user_id")}
    AND NOT EXISTS (SELECT 1 FROM push_sent p WHERE p.key = 'ready:' || o.id) LIMIT 50`).bind(since).all<{ key: string; user_id: string }>()
    .then((r) => sendNews(env, "ready", r.results, "orders/", now, send)));
  if (auto.has("refund")) await step("refund", env.DB.prepare(`SELECT r.order_id AS key, r.user_id FROM refund_requests r WHERE r.closed_at > ? AND r.status <> 'open' AND ${has("r.user_id")}
    AND NOT EXISTS (SELECT 1 FROM push_sent p WHERE p.key = 'refund:' || r.order_id) LIMIT 50`).bind(since).all<{ key: string; user_id: string }>()
    .then((r) => sendNews(env, "refund", r.results, "orders/", now, send)));
  // a membership's reading that waits (the very first is told by the payment), or a new one that was not added because of it
  if (auto.has("credit")) for (const [kind, status] of [["credit", "ready"], ["skipped", "skipped"]] as const) {
    await step(kind, env.DB.prepare(`SELECT c.id AS key, c.user_id FROM credits c JOIN memberships m ON m.id = c.membership_id WHERE c.given_at > ?1 AND c.status = ?2 AND c.given_at > m.created_at + 3600 AND ${has("c.user_id")}
      AND EXISTS (SELECT 1 FROM credits r WHERE r.user_id = c.user_id AND r.status = 'ready')
      AND NOT EXISTS (SELECT 1 FROM push_sent p WHERE p.key = ?3 || ':' || c.id) LIMIT 50`).bind(since, status, kind).all<{ key: string; user_id: string }>()
      .then((r) => sendNews(env, kind, r.results, "membership/", now, send)));
  }
  // a coupon that was given and not spent at once (an order paid with a public code also writes its row, already used)
  if (auto.has("coupon")) await step("coupon", env.DB.prepare(`SELECT m.whop_id || ':' || m.user_id AS key, m.user_id, c.type, c.amount FROM member_coupons m LEFT JOIN coupons c ON c.whop_id = m.whop_id WHERE m.given_at > ? AND m.used_at IS NULL
    AND EXISTS (SELECT 1 FROM push_subs s WHERE s.user_id = m.user_id AND s.coupons = 1)
    AND NOT EXISTS (SELECT 1 FROM push_sent p WHERE p.key = 'coupon:' || m.whop_id || ':' || m.user_id) LIMIT 100`).bind(since).all<{ key: string; user_id: string } & Off>()
    .then((r) => sendNews(env, "coupon", r.results, "", now, send)));
  // the last day: a member's own coupon between 11:00 and 21:00 where they live, sales and public codes as campaigns
  if (auto.has("last")) {
    await step("last coupons", env.DB.prepare(`SELECT m.whop_id || ':' || m.user_id AS key, m.user_id, c.type, c.amount,
      (SELECT s.tz FROM push_subs s WHERE s.user_id = m.user_id AND s.coupons = 1 ORDER BY s.updated_at DESC LIMIT 1) AS tz
      FROM member_coupons m JOIN coupons c ON c.whop_id = m.whop_id WHERE m.used_at IS NULL AND c.expires_at > ?1 + 3600 AND c.expires_at <= ?1 + 86400 AND m.given_at < c.expires_at - 172800
      AND EXISTS (SELECT 1 FROM push_subs s WHERE s.user_id = m.user_id AND s.coupons = 1)
      AND NOT EXISTS (SELECT 1 FROM coupon_hidden h WHERE h.user_id = m.user_id AND h.whop_id = m.whop_id)
      AND NOT EXISTS (SELECT 1 FROM push_sent p WHERE p.key = 'last:' || m.whop_id || ':' || m.user_id) LIMIT 1000`).bind(now).all<{ key: string; user_id: string; tz: string } & Off>()
      .then((r) => sendNews(env, "last", r.results.filter((x) => { const h = new Date((now + offset(x.tz, now)) * 1000).getUTCHours(); return h >= 11 && h < 21; }).slice(0, 100), "", now, send)));
    await step("last day", planLast(env, now));
  }
  // a sale is told 15 minutes after its start: the site and the prices follow it within a few minutes
  if (auto.has("sale")) await step("sale", (async () => {
    const s = await env.DB.prepare("SELECT id, type, amount FROM sales WHERE product_id IS NULL AND starts_at > ? AND starts_at <= ? AND stopped_at IS NULL AND (ends_at IS NULL OR ends_at > ?) ORDER BY starts_at DESC LIMIT 1")
      .bind(since, now - 900, now).first<{ id: number; type: string; amount: number }>();
    if (!s || !(await env.DB.prepare("INSERT OR IGNORE INTO push_sent (key, at) VALUES (?, ?)").bind(`sale:${s.id}`, now).run()).meta.changes) return;
    await env.DB.prepare("INSERT INTO push_campaigns (kind, texts, path, send_at, created_at, auto) VALUES ('sale', ?, 'readings/', ?, ?, 'sale')")
      .bind(JSON.stringify(saleWords(s.type, s.amount)), now, now).run();
  })());
  await step("campaigns", sendCampaigns(env, now, send));
  await step("local", sendLocal(env, now, send));
  if (auto.has("daily")) await step("daily", sendDaily(env, now, send));
}

/** Each night: what was told over a month ago is forgotten (nothing older than FRESH is looked at again), and how a local
 * one went round the world once it is out. */
export const forgetPushSent = (env: Env) => env.DB.batch([
  env.DB.prepare("DELETE FROM push_sent WHERE at < ?").bind(nowS() - 30 * 86400),
  env.DB.prepare("DELETE FROM push_zones WHERE campaign NOT IN (SELECT id FROM push_campaigns WHERE status = 'scheduled')"),
  env.DB.prepare("DELETE FROM push_counts WHERE day < date('now', '-400 days')"),
]);
