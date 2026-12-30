// node --experimental-strip-types --test api/tests/push.test.ts
// Notifications: the encryption read back as a browser would (RFC 8291), the signature, and who gets what, once,
// on the real schema (every migration, in node:sqlite).
import assert from "node:assert/strict";
import { notesFrom, notesQueries } from "../src/notes.ts";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { lastCall, nextMorning, pushOpened, sendDue } from "../src/push.ts";
import { b64u, encrypt, goodDevice, push, unb64u, vapidHeader } from "../src/webpush.ts";

const EC = { name: "ECDH", namedCurve: "P-256" } as const;
const u8 = (b: ArrayBuffer) => new Uint8Array(b);
const cat = (...p: Uint8Array[]) => new Uint8Array(Buffer.concat(p));
const kdf = async (salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, n: number) =>
  u8(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: salt as never, info: info as never }, await crypto.subtle.importKey("raw", ikm as never, "HKDF", false, ["deriveBits"]), n * 8));

test("a browser can read the message", async () => {
  const pair = await crypto.subtle.generateKey(EC, true, ["deriveBits"]) as CryptoKeyPair;
  const pub = u8(await crypto.subtle.exportKey("raw", pair.publicKey) as ArrayBuffer), auth = crypto.getRandomValues(new Uint8Array(16));
  const out = await encrypt({ endpoint: "", p256dh: b64u(pub), auth: b64u(auth) }, "Okuman hazır · 20 $");
  const salt = out.slice(0, 16), as = out.slice(21, 86);
  assert.equal(out[20], 65);
  const shared = u8(await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", as, EC, false, []) }, pair.privateKey, 256));
  const te = new TextEncoder();
  const ikm = await kdf(auth, shared, cat(te.encode("WebPush: info\0"), pub, as), 32);
  const key = await crypto.subtle.importKey("raw", await kdf(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16) as never, "AES-GCM", false, ["decrypt"]);
  const plain = u8(await crypto.subtle.decrypt({ name: "AES-GCM", iv: await kdf(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12) as never }, key, out.slice(86)));
  assert.equal(plain.at(-1), 2);
  assert.equal(new TextDecoder().decode(plain.slice(0, -1)), "Okuman hazır · 20 $");
});

test("the request is signed, and dead devices are told apart", async () => {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]) as CryptoKeyPair;
  const v = { publicKey: b64u(u8(await crypto.subtle.exportKey("raw", pair.publicKey) as ArrayBuffer)), privateKey: (await crypto.subtle.exportKey("jwk", pair.privateKey) as JsonWebKey).d!, subject: "https://wizyclub.com" };
  const h = await vapidHeader("https://fcm.googleapis.com/fcm/send/x", v);
  const [, jwt] = /^vapid t=([^,]+), k=/.exec(h)!;
  const [a, b, sig] = jwt.split(".");
  assert.ok(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pair.publicKey, unb64u(sig), new TextEncoder().encode(`${a}.${b}`)));
  assert.equal(JSON.parse(Buffer.from(b, "base64url").toString()).aud, "https://fcm.googleapis.com");
  const d = { endpoint: "https://fcm.googleapis.com/fcm/send/x", p256dh: v.publicKey, auth: b64u(new Uint8Array(16)) };
  const m = { title: "t", body: "b", url: "/" };
  for (const [status, want] of [[201, "ok"], [410, "gone"], [404, "gone"], [500, "failed"]] as const)
    assert.equal(await push(d, m, v, { fetchImpl: (async () => new Response(null, { status })) as typeof fetch }), want);
});

test("only the browsers' push services are accepted", () => {
  const keys = { p256dh: b64u(new Uint8Array(65)), auth: b64u(new Uint8Array(16)) };
  for (const ok of ["https://fcm.googleapis.com/fcm/send/a", "https://updates.push.services.mozilla.com/wpush/v2/a", "https://web.push.apple.com/a", "https://wns2-db5p.notify.windows.com/w/?t=a"]) assert.ok(goodDevice({ endpoint: ok, keys }), ok);
  for (const no of ["http://fcm.googleapis.com/a", "https://evil.com/fcm.googleapis.com", "https://fcm.googleapis.com.evil.com/a", "https://127.0.0.1/a", "https://fcm.googleapis.com:8443/a"]) assert.equal(goodDevice({ endpoint: no, keys }), null, no);
  assert.equal(goodDevice({ endpoint: "https://fcm.googleapis.com/a", keys: { p256dh: "x", auth: "y" } }), null);
});

test("the next 07:30 is the visitor's own", () => {
  const at = (iso: string) => Date.parse(iso) / 1000;
  assert.equal(nextMorning("Europe/Istanbul", at("2026-12-24T04:29:00Z")), at("2026-12-24T04:30:00Z"));
  assert.equal(nextMorning("Europe/Istanbul", at("2026-12-24T04:30:00Z")), at("2026-12-25T04:30:00Z"));
  assert.equal(nextMorning("America/New_York", at("2026-12-24T06:00:00Z")), at("2026-12-24T12:30:00Z"));
});

const T = Date.parse("2026-12-24T06:00:30Z") / 1000;
function world() {
  const raw = new DatabaseSync(":memory:");
  const dir = new URL("../migrations/", import.meta.url);
  for (const f of readdirSync(dir).sort()) raw.exec(readFileSync(new URL(f, dir), "utf8"));
  raw.exec("PRAGMA foreign_keys = OFF");
  raw.exec("UPDATE push_auto SET is_on = 1 WHERE kind = 'daily'"); // suspended since migration 0039; the code stays tested
  const stmt = (sql: string, params: unknown[] = []): any => ({
    bind: (...p: unknown[]) => stmt(sql, p),
    // D1 numbers its parameters (?1, ?2) as SQLite does
    all: async () => ({ results: raw.prepare(sql).all(...(params as never[])) }),
    first: async () => raw.prepare(sql).get(...(params as never[])) ?? null,
    run: async () => ({ meta: { changes: Number(raw.prepare(sql).run(...(params as never[])).changes) } }),
  });
  const DB = { prepare: (s: string) => stmt(s), batch: async (l: any[]) => Promise.all(l.map((x) => x.run())) };
  const env = { DB, SITE_ORIGIN: "https://site.test", VAPID_PUBLIC_KEY: "p", VAPID_PRIVATE_KEY: "k" } as never;
  const got: { to: string; title: string; body: string; url: string; image?: string; icon?: string }[] = [];
  const dead = new Set<string>();
  const send = (async (d: any, m: any) => { if (dead.has(d.endpoint)) return "gone"; got.push({ to: d.endpoint, title: m.title, body: m.body, url: m.url, ...(m.image && { image: m.image, icon: m.icon }) }); return "ok"; }) as never;
  const user = (id: string) => raw.exec(`INSERT INTO users (id, email, lang, created_at, last_login, birth_date) VALUES ('${id}', '${id}@x.test', 'en', 1, 1, '1990-01-01')`);
  const sub = (name: string, o: { user?: string; lang?: string; offers?: number; sign?: string; due?: number } = {}) => {
    if (o.user && o.lang) raw.prepare("UPDATE users SET lang = ? WHERE id = ?").run(o.lang, o.user); // a member's own language counts, not the device's
    raw.prepare("INSERT INTO push_subs (endpoint, p256dh, auth, user_id, lang, tz, offers, sales, coupons, news, sign, next_daily, created_at, updated_at) VALUES (?1, 'p', 'a', ?2, ?3, 'Europe/Istanbul', ?4, ?4, ?4, ?4, ?5, ?6, 1, 1)")
      .run(name, o.user ?? null, o.lang ?? "en", o.offers ?? 1, o.sign ?? null, o.due ?? null);
  };
  const campaign = (audience: string, lang: string | null = null, testUser: string | null = null) =>
    raw.prepare("INSERT INTO push_campaigns (kind, texts, path, audience, lang, test_user, send_at, created_at) VALUES ('news', ?, 'readings/', ?, ?, ?, ?, 1)")
      .run(JSON.stringify({ en: { title: "Hi", body: "x" }, tr: { title: "Selam", body: "y" } }), audience, lang, testUser, T - 1);
  return { raw, env, got, dead, user, sub, campaign, run: (at = T) => sendDue(env, at, send) };
}

test("a panel notification goes once, to its audience, in each device's language", async () => {
  const w = world(); w.user("u1"); w.user("u2");
  w.sub("guest"); w.sub("member", { user: "u1", lang: "tr" }); w.sub("no-offers", { user: "u2", offers: 0 }); w.sub("russian", { lang: "ru" });
  w.campaign("all"); await w.run(); await w.run(T + 60);
  assert.deepEqual(w.got.map((g) => `${g.to} ${g.title} ${g.url}`).sort(), ["guest Hi /en/readings/", "member Selam /tr/readings/", "russian Hi /ru/readings/"]);
  assert.deepEqual({ ...(w.raw.prepare("SELECT status, sent, failed FROM push_campaigns").get() as object) }, { status: "sent", sent: 3, failed: 0 });
  for (const [aud, lang, tu, want] of [["members", null, null, "member"], ["guests", "ru", null, "russian"], ["test", null, "u2", "no-offers"], ["buyers", null, null, ""]] as const) {
    w.got.length = 0; w.campaign(aud, lang, tu); await w.run();
    assert.equal(w.got.map((g) => g.to).join(), want, aud);
  }
});

test("more devices than one run takes: the next run goes on; dead devices are deleted; later and cancelled ones wait", async () => {
  const w = world(); for (let i = 0; i < 620; i++) w.sub(`d${i}`);
  w.dead.add("d3"); w.campaign("all");
  await w.run(); assert.equal(w.got.length, 499);
  await w.run(T + 60); assert.equal(w.got.length, 619);
  assert.equal(new Set(w.got.map((g) => g.to)).size, 619);
  assert.equal((w.raw.prepare("SELECT COUNT(*) AS n FROM push_subs").get() as { n: number }).n, 619);
  w.got.length = 0;
  w.campaign("all"); w.raw.exec(`UPDATE push_campaigns SET send_at = ${T + 3600} WHERE id = 2`);
  w.campaign("all"); w.raw.exec("UPDATE push_campaigns SET status = 'cancelled' WHERE id = 3");
  await w.run(T + 120); assert.equal(w.got.length, 0);
});

test("the morning horoscope: the sign's words of the day, once a day, and not hours late", async () => {
  const real = globalThis.fetch;
  globalThis.fetch = (async () => Response.json({ "2026-12-24": { leo: "Money is tight today." } })) as typeof fetch;
  try {
    const w = world(); w.sub("leo", { sign: "leo", due: T - 30 }); w.sub("late", { sign: "leo", due: T - 5 * 3600 }); w.sub("unwritten", { sign: "aries", due: T - 30 });
    await w.run(); await w.run(T + 60);
    assert.deepEqual(w.got, [{ to: "leo", title: "Leo today", body: "Money is tight today.", url: "/en/horoscope/leo/" }]);
    assert.equal((w.raw.prepare("SELECT next_daily AS n FROM push_subs WHERE endpoint = 'leo'").get() as { n: number }).n, Date.parse("2026-12-25T04:30:00Z") / 1000);
  } finally { globalThis.fetch = real; }
});

test("the morning horoscope calls a member by name, a guest by the sign", async () => {
  const real = globalThis.fetch;
  const day = { leo: { title: "bugün paran gidiyor", body: "Biri bekleyecek." } };
  globalThis.fetch = (async () => Response.json({ "2026-12-24": day })) as typeof fetch;
  try {
    const w = world(); for (const u of ["u1", "u2", "u3"]) w.user(u);
    w.raw.exec("UPDATE users SET first_name = 'Ümit' WHERE id = 'u1'; UPDATE users SET first_name = 'Nizamettin Ümit' WHERE id = 'u2'");
    const o = { lang: "tr", sign: "leo", due: T - 30 };
    w.sub("named", { ...o, user: "u1" }); w.sub("long", { ...o, user: "u2" }); w.sub("nameless", { ...o, user: "u3" }); w.sub("guest", o); w.sub("arabic", { ...o, lang: "ar" });
    await w.run();
    assert.deepEqual(w.got.map((g) => `${g.to}: ${g.title}`).sort(), ["arabic: برج الأسد، bugün paran gidiyor", "guest: Aslan, bugün paran gidiyor", "long: Nizamettin, bugün paran gidiyor", "named: Ümit, bugün paran gidiyor", "nameless: Aslan, bugün paran gidiyor"]);
    assert.equal(w.got[0]!.body, "Biri bekleyecek.");
    assert.equal((w.raw.prepare("SELECT title FROM daily_notes WHERE user_id = 'u1'").get() as { title: string }).title, "Ümit, bugün paran gidiyor");
  } finally { globalThis.fetch = real; }
});

test("a member is told everything in the language of their profile, whatever the site was open in on the device", async () => {
  const w = world(); w.user("u1"); w.sub("phone", { user: "u1", lang: "ar" }); w.sub("guest", { lang: "ar" });
  w.raw.exec("UPDATE users SET contact_lang = 'tr'");
  w.campaign("all"); await w.run();
  assert.deepEqual(w.got.map((g) => `${g.to} ${g.title} ${g.url}`).sort(), ["guest Hi /ar/readings/", "phone Selam /tr/readings/"]);
  w.got.length = 0; w.campaign("all", "tr"); w.campaign("members", "ar"); await w.run();
  assert.deepEqual(w.got.map((g) => g.to), ["phone"]);
  const bell = notesFrom(await Promise.all(notesQueries((w.env as any).DB, "u1", T).map((q) => q.all())) as never);
  assert.deepEqual(bell.notes.map((n) => n.title), ["Selam"]); // the same words stand once
  w.raw.exec("UPDATE users SET contact_lang = NULL"); w.got.length = 0; w.campaign("members", "ar"); await w.run(); // none chosen: the site's
  assert.deepEqual(w.got.map((g) => g.url), ["/ar/readings/"]);
});

test("a member's own news reach only their devices, once, and only while switched on", async () => {
  const w = world(); w.user("u1"); w.user("u2"); w.sub("a", { user: "u1", offers: 0 }); w.sub("b", { user: "u2" }); w.sub("guest");
  const order = (id: string, u: string, at: number | null) => w.raw.prepare("INSERT INTO orders (id, user_id, status, currency, total, lines, paid_at, updated_at, delivered_at) VALUES (?, ?, 'paid', 'usd', 8, '[]', 1, 1, ?)").run(id, u, at);
  order("pay_1", "u1", T - 60); order("pay_old", "u1", T - 86400); order("pay_wait", "u2", null);
  w.raw.exec(`INSERT INTO refund_requests (order_id, user_id, reason, status, created_at, closed_at) VALUES ('pay_wait', 'u2', 'other', 'declined', 1, ${T - 5})`);
  await w.run(); await w.run(T + 60);
  assert.deepEqual(w.got.map((g) => `${g.to} ${g.title} ${g.url}`).sort(), ["a Your reading is ready /en/orders/?id=pay_1", "b Refund request answered /en/orders/?id=pay_wait"]);
  w.raw.exec("UPDATE push_auto SET is_on = 0"); order("pay_2", "u1", T); w.got.length = 0;
  await w.run(T + 120); assert.equal(w.got.length, 0);
});

test("a coupon given is told to those who want offers, a spent one never", async () => {
  const w = world(); for (const u of ["u1", "u2", "u3"]) w.user(u); w.sub("a", { user: "u1" }); w.sub("b", { user: "u2", offers: 0 }); w.sub("c", { user: "u3" });
  w.raw.exec("INSERT INTO coupons (whop_id, code, type, amount, created_at) VALUES ('promo_1', 'HI', 'flat', 5, 1)");
  w.raw.exec(`INSERT INTO member_coupons (user_id, whop_id, given_at, used_at) VALUES ('u1', 'promo_1', ${T - 9}, NULL), ('u2', 'promo_1', ${T - 9}, NULL), ('u3', 'promo_1', ${T - 9}, ${T - 9})`);
  await w.run(); await w.run(T + 60);
  assert.deepEqual(w.got.map((g) => `${g.to} ${g.image}`), ["a undefined"]);
});

test("a sale is told once, a quarter of an hour after it starts, only when that is switched on", async () => {
  const w = world(); w.sub("a", { lang: "tr" });
  w.raw.exec(`INSERT INTO sales (name, type, amount, starts_at, created_at) VALUES ('Yeni yıl', 'percent', 20, ${T}, 1)`);
  await w.run(T + 1000); assert.equal(w.got.length, 0);
  w.raw.exec("UPDATE push_auto SET is_on = 1 WHERE kind = 'sale'");
  await w.run(T + 600); assert.equal(w.got.length, 0);
  await w.run(T + 1000); await w.run(T + 1060);
  assert.deepEqual(w.got.map((g) => `${g.title} ${g.image} ${g.icon}`), ["%20 indirim başladı /push/off/p20-tr.png /push/off/p20-tr-s.png"]);
});

test("one reading's own sale is never told as the shop's", async () => {
  const w = world(); w.sub("a", { lang: "tr" });
  w.raw.exec("DELETE FROM sales; UPDATE push_auto SET is_on = 1 WHERE kind IN ('sale', 'last')");
  w.raw.exec(`INSERT INTO sales (name, type, amount, starts_at, ends_at, created_at, product_id) VALUES ('x', 'percent', 60, ${T}, ${T + 90000}, 1, 110008)`);
  w.raw.exec(`INSERT INTO push_campaigns (kind, texts, path, send_at, created_at) VALUES ('sale', '{"en":{"title":"x","body":"x"}}', 'readings/', ${T + 950}, 1)`);
  await w.run(T + 1000); await w.run(T + 1060); await w.run(T + 40000);
  assert.equal(w.got.length, 0);
});

test("a coupon written in the panel shows what its code takes off; an uneven amount has no picture", async () => {
  const w = world(); w.sub("a");
  const add = (code: string, amount: number) => {
    w.raw.prepare("INSERT INTO campaigns (name, purpose, type, amount, audience, code, created_at) VALUES ('x', 'marketing', 'percent', ?, 'public', ?, 1)").run(amount, code);
    w.raw.prepare("INSERT INTO push_campaigns (kind, texts, path, send_at, created_at) VALUES ('coupon', ?, ?, ?, 1)")
      .run(JSON.stringify({ en: { title: code, body: "x" } }), `readings/?code=${code}`, T - 1);
  };
  add("NEW15", 15); add("ODD", 12.5); await w.run();
  assert.deepEqual(w.got.map((g) => `${g.title} ${g.image}`).sort(), ["NEW15 /push/off/p15.png", "ODD undefined"]);
});

test("a sale's or coupon's notification does not go out once the offer is over", async () => {
  const w = world(); w.sub("a");
  w.raw.exec("DELETE FROM sales"); // the one migration 0007 brought is still open
  w.raw.exec(`INSERT INTO sales (name, type, amount, starts_at, ends_at, created_at) VALUES ('x', 'percent', 20, 1, ${T - 1}, 1)`);
  w.raw.exec(`INSERT INTO campaigns (name, purpose, type, amount, audience, code, expires_at, created_at) VALUES ('x', 'marketing', 'percent', 20, 'public', 'OLD', ${T - 1}, 1)`);
  for (const [kind, path] of [["sale", "readings/"], ["coupon", "readings/?code=OLD"], ["news", "readings/"]])
    w.raw.prepare("INSERT INTO push_campaigns (kind, texts, path, send_at, created_at) VALUES (?, ?, ?, ?, 1)").run(kind, JSON.stringify({ en: { title: kind, body: "x" } }), path, T - 1);
  await w.run(); await w.run(T + 60);
  assert.deepEqual(w.got.map((g) => g.title), ["news"]);
  assert.deepEqual(w.raw.prepare("SELECT status FROM push_campaigns ORDER BY id").all().map((r) => r.status), ["expired", "expired", "sent"]);
});

test("the bell: a member sees what was sent to them and their own news, open offers only, the same one once", async () => {
  const w = world(); w.user("u1"); w.raw.exec("DELETE FROM sales");
  const read = async (at = T) => notesFrom(await Promise.all(notesQueries((w.env as any).DB, "u1", at).map((q) => q.all())) as never);
  const add = (kind: string, path: string, o: { audience?: string; lang?: string; at?: number; status?: string } = {}) =>
    w.raw.prepare("INSERT INTO push_campaigns (kind, texts, path, audience, lang, status, send_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1)")
      .run(kind, JSON.stringify({ en: { title: kind, body: "x" } }), path, o.audience ?? "all", o.lang ?? null, o.status ?? "sent", o.at ?? T - 100);
  assert.deepEqual(await read(), { notes: [], seen: 0 });
  w.raw.exec(`INSERT INTO sales (name, type, amount, starts_at, ends_at, created_at) VALUES ('x', 'percent', 50, 1, ${T + 1000}, 1)`);
  w.raw.exec(`INSERT INTO campaigns (name, purpose, type, amount, audience, code, expires_at, created_at) VALUES ('x', 'marketing', 'percent', 25, 'public', 'OLD', ${T - 1}, 1)`);
  add("sale", "readings/", { at: T - 300 }); add("sale", "readings/", { at: T - 200 }); add("coupon", "readings/?code=OLD"); add("wizy", "dream-meanings/", { audience: "members" });
  add("news", "a/", { audience: "guests" }); add("news", "b/", { audience: "test" }); add("news", "c/", { audience: "buyers" }); add("news", "d/", { lang: "ru" });
  add("news", "e/", { status: "scheduled" }); add("news", "f/", { at: T - 31 * 86400 });
  assert.deepEqual((await read()).notes.map((n) => `${n.kind} ${n.at - T} ${n.icon}`), ["wizy -100 undefined", "sale -200 /push/off/p50-s.png"]);
  assert.deepEqual((await read(T + 2000)).notes.map((n) => n.kind), ["wizy"]);
  w.raw.exec(`INSERT INTO orders (id, user_id, status, currency, total, lines, paid_at, updated_at, delivered_at) VALUES ('pay_1', 'u1', 'paid', 'usd', 8, '[]', 1, 1, ${T - 5})`);
  w.raw.exec("INSERT INTO coupons (whop_id, code, type, amount, created_at) VALUES ('promo_1', 'HI', 'flat', 5, 1)");
  w.raw.exec(`INSERT INTO member_coupons (user_id, whop_id, given_at) VALUES ('u1', 'promo_1', ${T - 9})`);
  w.raw.exec(`UPDATE users SET notes_seen_at = ${T - 50}`);
  const now = await read();
  assert.deepEqual(now.notes.slice(0, 2).map((n) => `${n.kind} ${n.path} ${n.icon}`), ["ready orders/?id=pay_1 undefined", "mine coupons undefined"]);
  assert.ok(now.notes.some((n) => n.path === "c/")); assert.equal(now.seen, T - 50);
  // deleted: gone, and the older copy of the same offer stays away; marked as unread: says so
  const sale = now.notes.find((n) => n.kind === "sale")!;
  w.raw.prepare("INSERT INTO note_marks (user_id, note, mark, at) VALUES ('u1', ?, 'hidden', 1), ('u1', 'ready:pay_1', 'unread', 1), ('u2', 'coupon:promo_1', 'hidden', 1)").run(sale.id);
  const after = await read();
  assert.ok(!after.notes.some((n) => n.kind === "sale")); assert.equal(after.notes.length, now.notes.length - 1);
  assert.deepEqual(after.notes.filter((n) => n.unread).map((n) => n.id), ["ready:pay_1"]);
});

test("only a guest's browser is told to keep a notification", async () => {
  const w = world(); w.user("u1"); w.sub("guest"); w.sub("member", { user: "u1" });
  const kept: string[] = [];
  w.campaign("all"); await sendDue(w.env, T, (async (d: any, m: any) => (kept.push(`${d.endpoint} ${m.keep}`), "ok")) as never);
  assert.deepEqual(kept.sort(), ["guest news", "member undefined"]);
});

test("each kind goes by its own switch", async () => {
  const w = world(); w.user("u1"); w.sub("a", { user: "u1" }); w.sub("b", { user: "u1" }); w.raw.exec("DELETE FROM sales");
  w.raw.exec("UPDATE push_subs SET sales = 0, orders = 0 WHERE endpoint LIKE '%a'; UPDATE push_subs SET news = 0, coupons = 0 WHERE endpoint LIKE '%b'");
  w.raw.exec(`INSERT INTO sales (name, type, amount, starts_at, ends_at, created_at) VALUES ('x', 'percent', 50, 1, ${T + 1000}, 1)`);
  w.raw.exec(`INSERT INTO orders (id, user_id, status, currency, total, lines, paid_at, updated_at, delivered_at) VALUES ('pay_1', 'u1', 'paid', 'usd', 8, '[]', 1, 1, ${T - 5})`);
  for (const [kind, path] of [["sale", "readings/"], ["wizy", "dream-meanings/"]]) w.raw.prepare("INSERT INTO push_campaigns (kind, texts, path, send_at, created_at) VALUES (?, ?, ?, ?, 1)").run(kind, JSON.stringify({ en: { title: kind, body: "x" } }), path, T - 1);
  const got: string[] = [];
  await sendDue(w.env, T, (async (d: any, m: any) => (got.push(`${d.endpoint.slice(-1)} ${m.title}`), "ok")) as never);
  assert.deepEqual(got.sort(), ["a wizy", "b Your reading is ready", "b sale"]);
});

test("the daily horoscope stands in the member's bell, the latest one, for a day", async () => {
  const w = world(); w.user("u1"); w.sub("m", { user: "u1", sign: "leo", due: T }); w.sub("g", { sign: "leo", due: T });
  const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(new Date(T * 1000));
  const real = globalThis.fetch; globalThis.fetch = (async () => new Response(JSON.stringify({ [day]: { leo: "Line." } }))) as never;
  const kept: string[] = [];
  try { await sendDue(w.env, T, (async (d: any, m: any) => (kept.push(`${d.endpoint} ${m.keep} ${m.icon}`), "ok")) as never); } finally { globalThis.fetch = real; }
  assert.deepEqual(kept.sort(), ["g daily /push/sign/leo.png", "m undefined /push/sign/leo.png"]);
  const read = async (at: number) => notesFrom(await Promise.all(notesQueries((w.env as any).DB, "u1", at).map((q) => q.all())) as never).notes.map((n) => `${n.kind} ${n.path} ${n.body}`);
  assert.deepEqual(await read(T + 60), ["daily horoscope/leo/ Line."]); assert.deepEqual(await read(T + 86401), []);
});

test("at everybody's own clock: each time zone in its turn, once; past ones the next day; not after the offer", async () => {
  const at = (iso: string) => Date.parse(iso) / 1000;
  const seven = at("2026-12-25T16:00:00Z"); // 19:00 in Türkiye
  const w = world();
  for (const [n, tz] of [["tokyo", "Asia/Tokyo"], ["home", "Europe/Istanbul"], ["ny", "America/New_York"], ["la", "America/Los_Angeles"]]) { w.sub(n); w.raw.prepare("UPDATE push_subs SET tz = ? WHERE endpoint = ?").run(tz, n); }
  const plan = (kind: string, created: number) => w.raw.prepare("INSERT INTO push_campaigns (kind, texts, path, send_at, created_at, local) VALUES (?, ?, 'readings/', ?, ?, 1)").run(kind, JSON.stringify({ en: { title: "Hi", body: "x" } }), seven, created);
  const go = async () => { const seen: string[] = []; for (let t = seven - 12 * 3600; t < seven + 40 * 3600; t += 900) { w.got.length = 0; await w.run(t); await w.run(t + 60); seen.push(...w.got.map((g) => `${g.to} ${(t - seven) / 3600}`)); } return seen; };
  const row = () => ({ ...(w.raw.prepare("SELECT status, sent FROM push_campaigns ORDER BY id DESC LIMIT 1").get() as object) });
  plan("news", seven - 86400);
  assert.deepEqual(await go(), ["tokyo -6", "home 0", "ny 8", "la 11"]); assert.deepEqual(row(), { status: "sent", sent: 4 });
  plan("news", seven - 4 * 3600); // written when it was past seven in Tokyo
  assert.deepEqual((await go()).filter((x) => !x.startsWith("tokyo -")), ["home 0", "ny 8", "la 11", "tokyo 18"]);
  w.raw.exec("DELETE FROM sales");
  w.raw.exec(`INSERT INTO sales (name, type, amount, starts_at, ends_at, created_at) VALUES ('x', 'percent', 20, 1, ${seven + 9 * 3600}, 1)`);
  plan("sale", seven - 86400);
  assert.deepEqual(await go(), ["tokyo -6", "home 0", "ny 8"]); assert.deepEqual(row(), { status: "sent", sent: 3 });
});

test("the last day: a sale and a told coupon once, at 11:00, only when switched on; a member's own coupon in their day", async () => {
  const at = (iso: string) => Date.parse(iso) / 1000;
  const end = at("2026-12-31T20:59:59Z"), eleven = at("2026-12-31T08:00:00Z");
  assert.equal(lastCall(end), eleven); assert.equal(lastCall(at("2026-12-31T10:00:00Z")), eleven - 86400);
  const w = world(); w.user("u1"); w.sub("m", { user: "u1", lang: "tr" }); w.sub("g");
  w.raw.exec("DELETE FROM sales");
  w.raw.exec(`INSERT INTO sales (name, type, amount, starts_at, ends_at, created_at) VALUES ('x', 'percent', 50, 1, ${end}, 1)`);
  for (const code of ["TOLD", "QUIET"]) w.raw.exec(`INSERT INTO campaigns (name, purpose, type, amount, audience, code, expires_at, created_at) VALUES ('x', 'marketing', 'percent', 10, 'public', '${code}', ${end}, 1)`);
  w.raw.exec(`INSERT INTO push_campaigns (kind, texts, path, audience, status, send_at, created_at) VALUES ('coupon', '{}', 'readings/?code=TOLD', 'members', 'sent', ${eleven - 5 * 86400}, 1)`);
  w.raw.exec(`INSERT INTO coupons (whop_id, code, type, amount, expires_at, created_at) VALUES ('p1', 'MINE', 'flat', 5, ${end}, 1)`);
  w.raw.exec("INSERT INTO member_coupons (user_id, whop_id, given_at) VALUES ('u1', 'p1', 1)");
  const go = async () => { const seen: string[] = []; for (let t = eleven - 14 * 3600; t < end + 86400; t += 1800) { w.got.length = 0; await w.run(t); seen.push(...w.got.map((g) => `${g.to} ${g.title} ${(t - eleven) / 3600}`)); } return seen.sort(); };
  assert.deepEqual(await go(), []);
  w.raw.exec("UPDATE push_auto SET is_on = 1 WHERE kind = 'last'");
  assert.deepEqual(await go(), ["g 50% off ends soon 0", "m %10 indirim kuponu bitiyor 0", "m %50 indirim bitiyor 0", "m Kuponun bitiyor 0"]);
  assert.deepEqual({ ...(w.raw.prepare("SELECT kind, sent FROM push_counts").get() as object) }, { kind: "last", sent: 1 });
});

test("taps on the automatic ones are counted by kind, and nothing else", async () => {
  const w = world();
  const tap = (id: unknown) => pushOpened({ env: { ...(w.env as object), KV: { get: async () => null, put: async () => {} }, SESSION_SECRET: "s" }, req: new Request("https://a.test/push/open", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) }) } as never);
  try { await tap("daily"); await tap("daily"); await tap("x"); } catch (e) { assert.fail(String(e)); }
  assert.deepEqual(w.raw.prepare("SELECT kind, opened FROM push_counts").all().map((r) => ({ ...r })), [{ kind: "daily", opened: 2 }]);
});

test("a member's notification carries its place in the bell; marked as read there, only that one is read", async () => {
  const w = world(); w.user("u1"); w.sub("m", { user: "u1" }); w.sub("g");
  w.campaign("all"); const got: string[] = [];
  await sendDue(w.env, T, (async (d: any, m: any) => (got.push(`${d.endpoint} ${m.note}`), "ok")) as never);
  assert.deepEqual(got.sort(), ["g undefined", "m c1"]);
  w.raw.exec("INSERT INTO note_marks (user_id, note, mark, at) VALUES ('u1', 'c1', 'read', 1)");
  const { notes } = notesFrom(await Promise.all(notesQueries((w.env as any).DB, "u1", T + 60).map((q) => q.all())) as never);
  assert.deepEqual(notes.map((n) => [n.id, n.read, n.unread]), [["c1", true, undefined]]);
});
