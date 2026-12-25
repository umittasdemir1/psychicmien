// Memberships against a stand-in for Whop, on the real schema (every migration, in node:sqlite) and through the real
// routes and the signed webhook (docs/ABONELIK-PLAN.md).
import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { afterEach, test } from "node:test";
import api from "../src/index.ts";
import { giveCredits, membershipsDue, syncMembership } from "../src/membership.ts";
import { orderTag } from "../src/store.ts";

const DAY = 86400, SITE = "https://wizyclub.com";
const real = globalThis.fetch;
afterEach(() => { globalThis.fetch = real; });
const iso = (s: number) => new Date(s * 1000).toISOString();
const now = () => Math.floor(Date.now() / 1000);

function world() {
  const raw = new DatabaseSync(":memory:");
  const dir = new URL("../migrations/", import.meta.url);
  for (const f of readdirSync(dir).sort()) raw.exec(readFileSync(new URL(f, dir), "utf8"));
  raw.exec("DELETE FROM tier_plans");
  for (const [id, tier, cur, price] of [["plan_plus", "plus", "USD", 14.99], ["plan_premium", "premium", "USD", 27.99], ["plan_plus_try", "plus", "TRY", 499], ["plan_premium_try", "premium", "TRY", 899]] as const) {
    raw.prepare("INSERT INTO tier_plans (plan_id, tier, currency, price, created_at) VALUES (?, ?, ?, ?, 1)").run(id, tier, cur, price);
  }
  const stmt = (sql: string, params: unknown[] = []): any => ({
    bind: (...p: unknown[]) => stmt(sql, p),
    all: async () => ({ results: raw.prepare(sql).all(...(params as never[])) }),
    first: async () => raw.prepare(sql).get(...(params as never[])) ?? null,
    run: async () => stmt(sql, params).now(),
    now: () => /^\s*(SELECT|WITH)/i.test(sql) ? { results: raw.prepare(sql).all(...(params as never[])), meta: { changes: 0 } } : { results: [], meta: { changes: Number(raw.prepare(sql).run(...(params as never[])).changes) } },
  });
  // as D1: a batch is one transaction
  const DB = { prepare: (s: string) => stmt(s), batch: async (l: any[]) => {
    raw.exec("BEGIN");
    try { const r = l.map((x) => x.now()); raw.exec("COMMIT"); return r; } catch (e) { raw.exec("ROLLBACK"); throw e; }
  } };
  const kv = new Map<string, string>();
  const mails: { to: string; subject: string; text: string }[] = [];
  const env = {
    DB, KV: { get: async (k: string) => kv.get(k) ?? null, put: async (k: string, v: string) => void kv.set(k, v), delete: async (k: string) => void kv.delete(k) },
    EMAIL: { send: async (m: any) => void mails.push(m) }, SITE_ORIGIN: SITE, SESSION_SECRET: "s", WHOP_API_KEY: "k", WHOP_WEBHOOK_SECRET: "ws_x",
    MAIL_FROM: "n@x", MAIL_NAME: "WizyClub", ORDERS_EMAIL: "orders@x",
  } as never;

  // Whop: its records, what it was asked to change, and what it refuses
  const w = { members: new Map<string, any>(), payments: new Map<string, any>(), calls: [] as string[], refuse: 0 };
  globalThis.fetch = (async (input: string, init: any = {}) => {
    const path = String(input).replace("https://api.whop.com/api/v1", ""), method = init.method ?? "GET", b = init.body ? JSON.parse(init.body) : {};
    if (method !== "GET") { w.calls.push(`${method} ${path} ${JSON.stringify(b)}`); if (w.refuse) return new Response("no", { status: w.refuse }); }
    const [, kind, id, act] = path.split("/");
    if (kind === "payments") return w.payments.has(id) ? Response.json(w.payments.get(id)) : new Response("", { status: 404 });
    if (kind === "promo_codes") return Response.json({ id: `promo_${w.calls.length}` });
    const m = w.members.get(id);
    if (!m) return new Response("", { status: 404 });
    if (method === "PATCH") Object.assign(m, b);
    if (act === "cancel") m.status = "canceled";
    return Response.json(m);
  }) as never;

  const user = (id: string, lang = "tr") => {
    raw.prepare("INSERT INTO users (id, email, lang, created_at, last_login, birth_date, country) VALUES (?, ?, ?, 1, 1, '1990-01-01', 'TR')").run(id, `${id.slice(0, 2)}@x.test`, lang);
    const token = createHash("sha256").update(id).digest("hex");
    raw.prepare("INSERT INTO auth_sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, 1, ?)").run(createHash("sha256").update(token).digest("hex"), id, now() + DAY);
    return token;
  };
  const waits: Promise<unknown>[] = [];
  const ctx = { waitUntil: (p: Promise<unknown>) => void waits.push(p), passThroughOnException() {} } as never;
  const run = async (req: Request) => { const r = await (api as any).fetch(req, env, ctx); await Promise.all(waits.splice(0)); return { status: r.status as number, body: (await r.json()) as any }; };
  const cookie = readFileSync(new URL("../src/auth.ts", import.meta.url), "utf8").match(/const COOKIE = "([^"]+)"/)![1];
  const call = (token: string, method: string, path: string, body?: unknown, country?: string) => run(Object.assign(new Request(`https://api.wizyclub.com${path}`, {
    method, headers: { origin: SITE, cookie: `${cookie}=${token}`, ...(method === "GET" ? {} : { "content-type": "application/json" }) }, ...(method === "GET" ? {} : { body: JSON.stringify(body ?? {}) }),
  }), { cf: { country } }));
  let n = 0;
  const event = (type: string, data: object, id = `msg_${++n}`, secret = "ws_x") => {
    const body = JSON.stringify({ type, data }), ts = String(now());
    const sig = createHmac("sha256", secret).update(`${id}.${ts}.${body}`).digest("base64");
    return run(new Request("https://api.wizyclub.com/webhooks/whop", { method: "POST", body, headers: { "webhook-id": id, "webhook-timestamp": ts, "webhook-signature": `v1,${sig}` } }));
  };
  const member = (id: string, plan: string, start: number, o: object = {}) =>
    w.members.set(id, { id, status: "active", variant_id: plan, scheduled_variant_id: null, cancel_at_period_end: false, current_period_start: iso(start), current_period_end: iso(start + 30 * DAY), ...o });
  const pay = async (id: string, mem: string, plan: string, at: number, uid: string, o: object = {}) => {
    w.payments.set(id, { id, membership_id: mem, variant_id: plan, billing_reason: "subscription_create", total: { amount: "14.99" }, usd_total: { amount: "14.99" }, refunded_amount: { amount: "0" }, paid_at: iso(at), metadata: { member: await orderTag({ env } as never, uid) }, ...o });
    return event("payment.succeeded", { id });
  };
  const credits = () => (raw.prepare("SELECT id, status FROM credits ORDER BY CAST(substr(id, instr(id, ':') + 1) AS INTEGER), CAST(replace(id, rtrim(id, '0123456789'), '') AS INTEGER)").all() as { id: string; status: string }[]).map((c) => `${c.id.split(":").at(-1)} ${c.status}`);
  const row = (id = "mem_1") => raw.prepare("SELECT * FROM memberships WHERE id = ?").get(id) as any;
  return { raw, env, w, mails, user, call, event, member, pay, credits, row };
}
const U1 = "11111111-1111-4111-8111-111111111111", U2 = "22222222-2222-4222-8222-222222222222";

test("a paid membership starts and gives its first reading at once; the same event again changes nothing", async () => {
  const x = world(), tok = x.user(U1), t = now() - 60;
  x.member("mem_1", "plan_plus", t);
  assert.equal((await x.pay("pay_abcdef1", "mem_1", "plan_plus", t, U1)).status, 200);
  await x.event("payment.succeeded", { id: "pay_abcdef1" }); await x.event("membership.activated", { id: "mem_1", variant_id: "plan_plus" });
  assert.deepEqual(x.credits(), ["0 ready"]);
  const { body } = await x.call(tok, "GET", "/membership");
  assert.equal(body.membership.tier, "plus"); assert.equal(body.membership.ready, true); assert.equal(body.membership.discount, 15);
  assert.equal(body.membership.next, t + 14 * DAY); assert.equal(body.payments.length, 1);
  assert.equal((x.raw.prepare("SELECT COUNT(*) AS n FROM orders").get() as any).n, 0); // a membership is not an order
});

test("without a payment that stands nothing is given: unpaid, failed, forged, or an upgrade's difference alone", async () => {
  const x = world(); x.user(U1); const t = now() - 60;
  x.member("mem_1", "plan_plus", t);
  await x.event("membership.activated", { id: "mem_1", variant_id: "plan_plus" });
  await x.pay("pay_failed1", "mem_1", "plan_plus", t, U1, { paid_at: null });
  await x.pay("pay_diff001", "mem_1", "plan_plus", t, U1, { billing_reason: "variant_change" });
  assert.deepEqual(x.credits(), []);
  assert.equal((await x.event("membership.activated", { id: "mem_1" }, "msg_f", "ws_other")).status, 401);
});

test("readings fall due on their days, never two waiting, and a used one makes room", async () => {
  for (const [plan, days] of [["plan_plus", [0, 14]], ["plan_premium", [0, 7, 14, 21]]] as const) {
    const x = world(); const tok = x.user(U1); const t = now() - 60;
    x.member("mem_1", plan, t); await x.pay("pay_abcdef1", "mem_1", plan, t, U1);
    const at = async (d: number) => { await giveCredits(x.env, x.row(), t + d * DAY + 60); await giveCredits(x.env, x.row(), t + d * DAY + 120); };
    await at(days[1]);
    assert.deepEqual(x.credits(), ["0 ready", `${days[1]} skipped`]);
    assert.equal((await x.call(tok, "POST", "/membership/reading", { name: "Ümit", love: "single" })).status, 200);
    for (let d = days[1] + 1; d < 30; d++) await at(d);
    const want = days.length === 2 ? ["0 used", "14 skipped"] : ["0 used", "7 skipped", "14 ready", "21 skipped"];
    assert.deepEqual(x.credits(), want);
  }
});

test("what was accepted before paying is kept once, at the first payment; a renewal accepts nothing new", async () => {
  const x = world(); x.user(U1);
  x.member("mem_1", "plan_plus", now());
  const consent = "terms/tr/2026-12-18 refunds/tr/2026-12-18 delivery/tr/2026-12-22 membership/tr/996a5681";
  const metadata = { member: await orderTag({ env: x.env } as never, U1), lang: "tr", consent };
  await x.pay("pay_first01", "mem_1", "plan_plus", now(), U1, { metadata });
  await x.event("payment.succeeded", { id: "pay_first01" });
  await x.pay("pay_renew01", "mem_1", "plan_plus", now(), U1, { metadata, billing_reason: "subscription_cycle" });
  const kept = x.raw.prepare("SELECT user_id, ref, lang, text_version FROM consents WHERE kind = 'order'").all().map((r) => ({ ...r }));
  assert.deepEqual(kept, [{ user_id: U1, ref: "pay_first01", lang: "tr", text_version: consent }]);
});

test("a renewal opens a new month once, whatever order its events come in; a start moved a little is the same month", async () => {
  const x = world(); x.user(U1); const t = now() - 30 * DAY - 60, t2 = t + 30 * DAY;
  x.member("mem_1", "plan_plus", t);
  x.raw.exec("UPDATE users SET created_at = 1"); await x.pay("pay_abcdef1", "mem_1", "plan_plus", t, U1);
  assert.deepEqual(x.credits(), []); // that month is already over
  // Whop has moved on, the payment is not in yet
  x.member("mem_1", "plan_plus", t2); await x.event("membership.updated", { id: "mem_1", variant_id: "plan_plus" });
  assert.deepEqual(x.credits(), []);
  await x.pay("pay_abcdef2", "mem_1", "plan_plus", t2 + 5, U1, { billing_reason: "subscription_cycle", metadata: {} });
  assert.deepEqual(x.credits(), ["0 ready"]);
  x.member("mem_1", "plan_plus", t2 + 3600); await x.event("membership.updated", { id: "mem_1", variant_id: "plan_plus" });
  assert.deepEqual(x.credits(), ["0 ready"]);
});

test("the reading becomes an order: details, emails, name kept; two taps at once make one order", async () => {
  const x = world(), tok = x.user(U1), t = now() - 60;
  x.member("mem_1", "plan_premium", t); await x.pay("pay_abcdef1", "mem_1", "plan_premium", t, U1);
  assert.equal((await x.call(tok, "POST", "/membership/reading", { name: "Ümit" })).status, 400);
  const both = await Promise.all([1, 2].map(() => x.call(tok, "POST", "/membership/reading", { name: "Ümit", love: "married" })));
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
  const orders = x.raw.prepare("SELECT * FROM orders").all() as any[];
  assert.equal(orders.length, 1);
  const o = orders[0];
  assert.deepEqual([o.method, o.total, o.tier, o.status, o.lines], ["credit", 0, "premium", "paid", '[{"id":900001,"qty":1}]']);
  assert.deepEqual(JSON.parse(o.details), [{ name: "Ümit", birth: "1990-01-01", country: "TR", love: "married" }]);
  assert.equal(x.mails.filter((m) => !/üyeliğin/.test(m.subject)).length, 2);
  assert.match(x.mails.find((m) => m.to === "11@x.test" && !/üyeliğin/.test(m.subject))!.text, /Pusula Okuması/);
  const shop = x.mails.find((m) => m.to === "orders@x")!.text;
  assert.match(shop, /Üyelik okuması/); assert.match(shop, /Premium · öncelikli/); assert.match(shop, /İlişki durumu: Evli/);
  const seen = await x.call(tok, "GET", `/orders/one?id=${o.id}`);
  assert.equal(seen.body.order.method, "credit");
  // the next one needs nothing typed
  x.raw.exec("UPDATE credits SET status = 'ready', order_id = NULL");
  assert.equal((await x.call(tok, "POST", "/membership/reading")).status, 200);
});

test("when the order cannot be written the reading is not lost", async () => {
  const x = world(), tok = x.user(U1), t = now() - 60;
  x.member("mem_1", "plan_plus", t); await x.pay("pay_abcdef1", "mem_1", "plan_plus", t, U1);
  x.raw.exec("CREATE TRIGGER broken BEFORE INSERT ON orders BEGIN SELECT RAISE(ABORT, 'broken'); END");
  assert.equal((await x.call(tok, "POST", "/membership/reading", { name: "A", love: "single" })).status, 500);
  assert.deepEqual(x.credits(), ["0 ready"]);
});

test("cancelling keeps the month and can be taken back; when it ends the waiting reading ends", async () => {
  const x = world(), tok = x.user(U1), t = now() - 60;
  x.member("mem_1", "plan_plus", t); await x.pay("pay_abcdef1", "mem_1", "plan_plus", t, U1);
  let m = (await x.call(tok, "POST", "/membership/cancel")).body.membership;
  assert.deepEqual([m.cancel, m.ready, m.discount, m.next], [true, true, 15, t + 14 * DAY]);
  assert.equal((await x.call(tok, "POST", "/membership/change", { tier: "premium" })).status, 409);
  m = (await x.call(tok, "POST", "/membership/resume")).body.membership; assert.equal(m.cancel, false);
  x.w.members.get("mem_1").status = "canceled";
  await x.event("membership.updated", { id: "mem_1", variant_id: "plan_plus" });
  assert.deepEqual(x.credits(), ["0 ended"]);
  assert.equal((await x.call(tok, "GET", "/membership")).body.membership, null);
  assert.equal((await x.call(tok, "POST", "/membership/reading", { name: "A", love: "single" })).status, 404);
  assert.equal((await x.call(tok, "POST", "/membership/start", { tier: "plus" })).body.plan, "plan_plus");
});

test("a failed payment stops new readings and the discount until it is paid", async () => {
  const x = world(), tok = x.user(U1), t = now() - 60;
  x.member("mem_1", "plan_plus", t, { status: "past_due" }); await x.event("membership.updated", { id: "mem_1", variant_id: "plan_plus" });
  x.raw.prepare("UPDATE memberships SET user_id = ?").run(U1);
  const m = (await x.call(tok, "GET", "/membership")).body.membership;
  assert.deepEqual([m.status, m.ready, m.discount], ["past_due", false, 0]);
  assert.equal((await x.call(tok, "POST", "/membership/discount")).status, 404);
  assert.equal((await x.call(tok, "POST", "/membership/start", { tier: "plus" })).status, 409); // no second one beside it
  x.w.members.get("mem_1").status = "active"; await x.pay("pay_abcdef2", "mem_1", "plan_plus", t + 30, U1);
  assert.deepEqual(x.credits(), ["0 ready"]);
});

test("another plan starts at the next payment, up or down, and can be taken back until then", async () => {
  const x = world(), tok = x.user(U1), t = now() - 30 * DAY - 60, t2 = t + 30 * DAY;
  x.member("mem_1", "plan_plus", t2); await x.pay("pay_abcdef1", "mem_1", "plan_plus", t2, U1);
  const to = async (tier: string) => (await x.call(tok, "POST", "/membership/change", { tier })).body.membership;
  let m = await to("premium"); assert.deepEqual([m.tier, m.nextTier, m.discount], ["plus", "premium", 15]);
  assert.match(x.w.calls.at(-1)!, /PATCH .*"scheduled_variant_id":"plan_premium"/);
  const asked = x.w.calls.length; await to("premium"); assert.equal(x.w.calls.length, asked); // the same again asks nothing
  m = await to("plus"); assert.equal(m.nextTier, null);
  await to("premium");
  x.w.refuse = 400; assert.equal((await x.call(tok, "POST", "/membership/change", { tier: "plus" })).status, 409); x.w.refuse = 0;
  // the next month begins as Premium, four readings
  const t3 = t2 + 30 * DAY; x.member("mem_1", "plan_premium", t3);
  await x.pay("pay_abcdef2", "mem_1", "plan_premium", t3, U1, { billing_reason: "subscription_cycle" });
  for (let d = 0; d < 30; d++) await giveCredits(x.env, x.row(), t3 + d * DAY + 60);
  assert.equal((x.raw.prepare("SELECT COUNT(*) AS n FROM credits WHERE id LIKE ?").get(`mem_1:${t3}:%`) as any).n, 4);
  assert.deepEqual([x.row().tier, x.row().next_tier], ["premium", null]);
});

test("a refunded month takes its waiting reading back", async () => {
  const x = world(), tok = x.user(U1), t = now() - 60;
  x.member("mem_1", "plan_plus", t); await x.pay("pay_abcdef1", "mem_1", "plan_plus", t, U1);
  await x.pay("pay_abcdef1", "mem_1", "plan_plus", t, U1, { refunded_amount: { amount: "14.99" } });
  assert.deepEqual(x.credits(), ["0 ended"]);
  assert.equal((await x.call(tok, "POST", "/membership/reading", { name: "A", love: "single" })).status, 409);
});

test("the member's code: made once, given again until used, marked by the order that used it", async () => {
  const x = world(), tok = x.user(U1), t = now() - 60;
  x.member("mem_1", "plan_premium", t); await x.pay("pay_abcdef1", "mem_1", "plan_premium", t, U1);
  const a = (await x.call(tok, "POST", "/membership/discount")).body, b = (await x.call(tok, "POST", "/membership/discount")).body;
  assert.deepEqual(a, b); assert.equal(a.percent, 20);
  assert.match(x.w.calls.at(-1)!, /"amount_off":20.*"stock":1/);
  const promo = (x.raw.prepare("SELECT whop_id FROM member_codes").get() as any).whop_id;
  await x.pay("pay_reading", null as never, "plan_other", t, U1, { membership_id: null, promo_code_id: promo, metadata: { member: await orderTag({ env: x.env } as never, U1), "1_reading": "310012 x1" } });
  assert.notEqual((await x.call(tok, "POST", "/membership/discount")).body.code, a.code);
  assert.equal((x.raw.prepare("SELECT tier FROM orders WHERE id = 'pay_reading'").get() as any).tier, "premium");
  assert.match(x.mails.find((m) => m.to === "orders@x")!.text, /Üye indirimi %20/);
});

test("one member never sees or uses another's; a one-time reading at Whop is no membership", async () => {
  const x = world(), other = x.user(U2); x.user(U1); const t = now() - 60;
  x.member("mem_1", "plan_plus", t); await x.pay("pay_abcdef1", "mem_1", "plan_plus", t, U1);
  assert.deepEqual((await x.call(other, "GET", "/membership")).body, { membership: null, credits: [], payments: [] });
  for (const [p, b] of [["cancel", {}], ["reading", { name: "A", love: "single" }], ["discount", {}]] as const) assert.equal((await x.call(other, "POST", `/membership/${p}`, b)).status, 404);
  x.member("mem_9", "plan_reading", t, { status: "completed" });
  assert.equal((await x.event("membership.activated", { id: "mem_9", variant_id: "plan_reading" })).body.ignored, true);
  assert.equal(await syncMembership(x.env, "mem_9"), null);
  assert.equal(x.row("mem_9"), undefined);
});

test("the cron gives what is due and looks again at a membership whose month is over", async () => {
  const x = world(); x.user(U1); const t = now() - 60;
  x.member("mem_1", "plan_plus", t); await x.pay("pay_abcdef1", "mem_1", "plan_plus", t, U1);
  await membershipsDue(x.env, t + 14 * DAY + 60);
  assert.deepEqual(x.credits(), ["0 ready", "14 skipped"]);
  x.w.members.get("mem_1").status = "expired";
  await membershipsDue(x.env, t + 31 * DAY);
  assert.equal(x.row().status, "expired"); assert.deepEqual(x.credits(), ["0 ended", "14 skipped"]);
});

test("deleting the account ends the membership at Whop first, or does not delete", async () => {
  const { stopMemberships } = await import("../src/membership.ts");
  const x = world(); x.user(U1); const t = now() - 60;
  x.member("mem_1", "plan_plus", t); await x.pay("pay_abcdef1", "mem_1", "plan_plus", t, U1);
  x.w.refuse = 503; await assert.rejects(stopMemberships(x.env, U1)); assert.equal(x.row().status, "active");
  x.w.refuse = 0; await stopMemberships(x.env, U1);
  assert.equal(x.w.members.get("mem_1").status, "canceled"); assert.equal(x.row().status, "canceled");
  await stopMemberships(x.env, U1);
});

test("the member is told each thing once, whoever changed it, with the amount and the day", async () => {
  const x = world(), tok = x.user(U1), t = now() - 60, told = () => x.mails.filter((m) => m.to === "11@x.test").map((m) => m.subject);
  x.member("mem_1", "plan_plus", t);
  await x.pay("pay_t000001", "mem_1", "plan_plus", t, U1);
  await x.event("payment.succeeded", { id: "pay_t000001" }); await x.event("membership.activated", { id: "mem_1", variant_id: "plan_plus" });
  assert.deepEqual(told(), ["Plus üyeliğin başladı"]);
  const text = x.mails[0].text;
  assert.match(text, /hep bu para biriminde/); assert.match(text, /sonraki ödeme gününde/); assert.match(text, /\$14,99/); assert.match(text, /\/tr\/membership\//); assert.doesNotMatch(text, /\{|undefined|NaN/);
  await x.call(tok, "POST", "/membership/change", { tier: "premium" });
  assert.match(told().at(-1)!, /Premium oluyor/); assert.match(x.mails.at(-1)!.text, /\$27,99/);
  await x.call(tok, "POST", "/membership/change", { tier: "plus" }); assert.equal(told().length, 2);
  await x.call(tok, "POST", "/membership/change", { tier: "premium" }); assert.equal(told().length, 3); // chosen again, told again
  x.w.members.get("mem_1").cancel_at_period_end = true; x.w.members.get("mem_1").scheduled_variant_id = null; // cancelled at Whop
  await x.event("membership.updated", { id: "mem_1", variant_id: "plan_plus" }); await x.event("membership.cancel_at_period_end_changed", { id: "mem_1", variant_id: "plan_plus" });
  assert.equal(told().filter((s) => s === "Üyeliğin iptal edildi").length, 1);
  x.w.members.get("mem_1").status = "past_due"; await x.event("membership.deactivated", { id: "mem_1", variant_id: "plan_plus" });
  assert.equal(told().at(-1), "Üyelik ödemen alınamadı");
  x.w.members.get("mem_1").status = "canceled"; await x.event("membership.deactivated", { id: "mem_1", variant_id: "plan_plus" });
  assert.equal(told().at(-1), "Üyeliğin sona erdi"); assert.equal(told().length, 6);
});

test("a reading in the middle of the month is told by email, on the phone and in the bell; one not added too", async () => {
  const x = world(), tok = x.user(U1), t = now() - 14 * DAY - 60;
  x.member("mem_1", "plan_plus", t);
  await x.pay("pay_m000001", "mem_1", "plan_plus", t, U1);
  // paid 14 days ago, so both readings are due at once here: the first waits, the second is not added
  x.raw.prepare("UPDATE memberships SET created_at = ?").run(t);
  const { notesQueries, notesFrom } = await import("../src/notes.ts");
  const bell = async () => notesFrom(await (x.env as any).DB.batch(notesQueries((x.env as any).DB, U1, now()))).notes.map((n) => `${n.kind} ${n.path}`).sort();
  assert.deepEqual(await bell(), ["credit membership/", "skipped membership/"]);
  // the first used, the second given: an email of its own
  x.raw.prepare("DELETE FROM credits WHERE id LIKE '%:14'").run();
  assert.equal((await x.call(tok, "POST", "/membership/reading", { name: "Ayşe Y", love: "single" })).status, 200);
  assert.deepEqual(await bell(), []);
  await x.event("membership.updated", { id: "mem_1", variant_id: "plan_plus" });
  assert.deepEqual(x.credits(), ["0 used", "14 ready"]);
  assert.equal(x.mails.filter((m) => m.subject === "Yeni Pusula Okuman açıldı").length, 1);
  assert.deepEqual(await bell(), ["credit membership/"]);
});

test("the phone is told once of a waiting reading, not of the one just paid for", async () => {
  const x = world(); x.user(U1); const t = now() - 60, env = Object.assign(x.env as any, { VAPID_PRIVATE_KEY: "k" });
  x.raw.prepare("INSERT INTO push_subs (endpoint, p256dh, auth, lang, tz, user_id, created_at, updated_at, orders) VALUES ('https://p.test/1', 'a', 'b', 'tr', 'Europe/Istanbul', ?, 1, 1, 1)").run(U1);
  x.member("mem_1", "plan_plus", t); await x.pay("pay_p000001", "mem_1", "plan_plus", t, U1);
  const { sendDue } = await import("../src/push.ts"); const sent: any[] = [];
  const send = (async (_to: unknown, m: any) => { sent.push(m); return "ok"; }) as never;
  await sendDue(env, now(), send); assert.equal(sent.length, 0);
  x.raw.prepare("UPDATE memberships SET created_at = created_at - 100000").run();
  await sendDue(env, now(), send); await sendDue(env, now(), send);
  const words = JSON.stringify(sent); assert.equal(sent.length, 1, words);
  assert.match(words, /Pusula Okuman seni bekliyor/); assert.match(words, /tr\/membership\//);
});

test("money back for a month is told to the member and to the shop, once", async () => {
  const x = world(); x.user(U1); const t = now() - 60;
  x.member("mem_1", "plan_plus", t);
  await x.pay("pay_r000001", "mem_1", "plan_plus", t, U1, { customer_email: "11@x.test" });
  x.w.payments.get("pay_r000001").refunded_amount = { amount: "14.99" };
  await x.event("refund.created", { id: "re_1", payment: { id: "pay_r000001" } }); await x.event("payment.refunded", { id: "pay_r000001" });
  assert.equal(x.mails.filter((m) => /14[.,]99/.test(m.text) && /refund/i.test(m.subject)).length, 1);
  assert.equal(x.mails.filter((m) => m.to === "orders@x").length, 1);
});

test("while the plans are not set, memberships are closed", async () => {
  const x = world(), tok = x.user(U1); x.raw.exec("UPDATE tier_plans SET retired_at = 1");
  assert.equal((await x.call(tok, "POST", "/membership/start", { tier: "plus" })).status, 503);
  assert.equal((await x.call(tok, "GET", "/store")).body.membership, null);
});

const PAID_WITH = {
  tax: { presentment_amount: { amount: "61.42", currency: "try" } }, amount_charged: { amount: "368.53", currency: "try" },
  payment_instrument: { display_name: "Visa •••• 4242" }, statement_descriptor: "WHOP*WIZYCLUB",
};

test("our own emails carry the receipt, in the currency paid: an order's, once; a membership's payment", async () => {
  const x = world(), t = Date.parse("2026-12-25T16:56:27Z") / 1000;
  const order = { id: "pay_order001", total: { amount: "7.00" }, usd_total: { amount: "7.00" }, refunded_amount: { amount: "0" }, paid_at: iso(t), customer_email: "b@x.test", ...PAID_WITH };
  for (const lang of ["tr", "en", "es", "ar", "ru"]) {
    x.w.payments.set(`pay_order_${lang}`, { ...order, id: `pay_order_${lang}`, metadata: { "1_reading": "110008 x1", "1_name": "A", lang } });
    await x.event("payment.succeeded", { id: `pay_order_${lang}` }); await x.event("payment.succeeded", { id: `pay_order_${lang}` });
  }
  const mine = x.mails.filter((m) => m.to === "b@x.test") as any[];
  assert.equal(mine.length, 5);
  for (const m of mine) for (const part of [m.text, m.html]) { assert.match(part, /Visa •••• 4242/); assert.match(part, /WHOP\*WIZYCLUB/); assert.match(part, /Whop Inc\./); assert.doesNotMatch(part, /undefined|NaN|\{brand\}/); }
  assert.match(mine[0].text, /Ödenen tutar: ₺368,53\nVergi \(dahil\): ₺61,42\n[^\n]+\nTarih: 25 Aralık 2026\nÖdeme numarası: order_tr/);

  x.user(U1); const now0 = now() - 60; x.member("mem_1", "plan_plus", now0);
  await x.pay("pay_member1", "mem_1", "plan_plus", now0, U1, { ...PAID_WITH, amount_charged: { amount: "14.99", currency: "usd" }, tax: null });
  const started = x.mails.find((m) => m.to === "11@x.test")!.text;
  assert.match(started, /Ödenen tutar: \$14,99/); assert.match(started, /Ödeme numarası: member1/); assert.doesNotMatch(started, /Vergi/);
});

test("a member's own reading costs nothing: its email has no receipt; a payment Whop does not answer for still gets its email", async () => {
  const x = world(), tok = x.user(U1), t = now() - 60;
  x.member("mem_1", "plan_plus", t);
  await x.pay("pay_member1", "mem_1", "plan_plus", t, U1, PAID_WITH);
  await x.call(tok, "POST", "/membership/reading", { name: "A", love: "single" });
  const own = x.mails.find((m) => m.to === "11@x.test" && /Pusula Okuması/.test(m.text) && !/üyeliğin/.test(m.subject));
  assert.ok(own); assert.doesNotMatch(own.text, /Ödeme bilgileri/);

  const { tellMember } = await import("../src/membership-mails.ts");
  const y = world(); y.user(U1); y.member("mem_1", "plan_plus", t); await y.pay("pay_member1", "mem_1", "plan_plus", t, U1);
  y.raw.exec("DELETE FROM sent_mails"); y.mails.length = 0; y.w.payments.clear();
  await tellMember(y.env, "mem_1", { plus: { price: 14.99 }, premium: { price: 27.99 } });
  assert.equal(y.mails.length, 1); assert.doesNotMatch(y.mails[0].text, /Ödeme bilgileri/);
});

test("the day before it renews the member is reminded, once a month, with the plan and price to come; never a cancelled one", async () => {
  const x = world(); x.user(U1); x.user(U2, "en"); const t = now() - 60, end = t + 30 * DAY;
  const soon = () => x.mails.filter((m) => /yenileniyor|renews on/.test(m.subject));
  x.member("mem_1", "plan_plus", t); await x.pay("pay_s000001", "mem_1", "plan_plus", t, U1);
  x.member("mem_2", "plan_plus", t); await x.pay("pay_s000002", "mem_2", "plan_plus", t, U2);
  await membershipsDue(x.env, end - DAY - 3600); assert.equal(soon().length, 0);
  // cancelled at Whop without a word to us: read again before the reminder
  x.w.members.get("mem_2").cancel_at_period_end = true; x.w.members.get("mem_1").scheduled_variant_id = "plan_premium";
  await membershipsDue(x.env, end - DAY + 60); await membershipsDue(x.env, end - DAY + 1200); await membershipsDue(x.env, end - 60);
  assert.equal(soon().length, 1); assert.equal(soon()[0].to, "11@x.test");
  assert.match(soon()[0].text, /Premium üyeliğinin sonraki 30 günü için \$27,99/); assert.doesNotMatch(soon()[0].text, /\{|undefined|NaN|Ödeme bilgileri/);
  // the next month has its own
  x.member("mem_1", "plan_premium", end); await x.pay("pay_s000003", "mem_1", "plan_premium", end, U1, { billing_reason: "subscription_cycle" });
  await membershipsDue(x.env, end + 29 * DAY + 60); assert.equal(soon().length, 2);
});

test("a membership is charged in the currency of the visitor's country, or in dollars, never in another one", async () => {
  const x = world(), tok = x.user(U1);
  const start = async (currency: string, country: string) => { const { body } = await x.call(tok, "POST", "/membership/start", { tier: "plus", currency }, country); return `${body.plan} ${body.price} ${body.currency}`; };
  assert.equal(await start("TRY", "TR"), "plan_plus_try 499 TRY");
  assert.equal(await start("TRY", "DE"), "plan_plus 14.99 USD");
  assert.equal(await start("USD", "TR"), "plan_plus 14.99 USD");
  assert.equal(await start("EUR", "DE"), "plan_plus 14.99 USD"); // no euro plan yet
});

test("a membership in lira: its emails, another plan and a refund stay in lira; the shop's books are in dollars", async () => {
  const x = world(), tok = x.user(U1, "en"), t = now() - 60;
  const lira = (n: string) => ({ amount: n, currency: "try" });
  x.member("mem_1", "plan_plus_try", t);
  await x.pay("pay_lira001", "mem_1", "plan_plus_try", t, U1, { customer_email: "11@x.test", currency: "try", total: lira("499.00"), amount_charged: lira("499.00"), usd_total: { amount: "9.70" } });
  const { membership, payments } = (await x.call(tok, "GET", "/membership")).body;
  assert.deepEqual([membership.currency, membership.price, membership.ready], ["TRY", 499, true]);
  assert.deepEqual([payments[0].amount, payments[0].currency], [499, "TRY"]);
  assert.ok(x.mails.some((m) => /started/.test(m.subject) && /TRY.?499/.test(m.text)));
  await x.call(tok, "POST", "/membership/change", { tier: "premium" });
  assert.equal(x.w.members.get("mem_1").scheduled_variant_id, "plan_premium_try");
  assert.equal(x.row().price, 899);
  // half of it goes back: the month still stands; all of it: it does not
  x.w.payments.get("pay_lira001").refunded_amount = lira("249.50");
  await x.event("payment.refunded", { id: "pay_lira001" });
  assert.equal((x.raw.prepare("SELECT refunded FROM membership_payments").get() as any).refunded, 4.85);
  assert.deepEqual(x.credits(), ["0 ready"]);
  x.w.payments.get("pay_lira001").refunded_amount = lira("499.00");
  await x.event("payment.refunded", { id: "pay_lira001" });
  assert.deepEqual(x.credits(), ["0 ended"]);
  assert.ok(x.mails.some((m) => /refund/i.test(m.subject) && /TRY.?499/.test(m.text)));
});

test("a reading paid in lira keeps its refund in dollars, and the lira code of a coupon spends the coupon", async () => {
  const x = world(); x.user(U1);
  const lira = (n: string) => ({ amount: n, currency: "try" });
  x.raw.exec("INSERT INTO coupons (whop_id, code, type, amount, currency, everyone, created_at) VALUES ('promo_usd', 'WELCOME5', 'flat', 5, 'usd', 1, 1); INSERT INTO coupon_amounts (whop_id, coupon_id, currency, amount) VALUES ('promo_try', 'promo_usd', 'TRY', 200)");
  x.w.payments.set("pay_read001", { id: "pay_read001", currency: "try", total: lira("400.00"), amount_charged: lira("400.00"), usd_total: { amount: "8.00" }, refunded_amount: lira("100.00"), paid_at: iso(now()), promo_code_id: "promo_try", metadata: { member: await orderTag({ env: x.env } as never, U1), "1_reading": "110008 x1" } });
  await x.event("payment.succeeded", { id: "pay_read001" });
  const o = x.raw.prepare("SELECT status, currency, total, refunded, refunded_charged, usd_total FROM orders").get() as any;
  assert.deepEqual({ ...o }, { status: "partly_refunded", currency: "try", total: 400, refunded: 2, refunded_charged: 100, usd_total: 8 });
  assert.equal((x.raw.prepare("SELECT whop_id FROM member_coupons WHERE used_at IS NOT NULL").get() as any).whop_id, "promo_usd");
});
