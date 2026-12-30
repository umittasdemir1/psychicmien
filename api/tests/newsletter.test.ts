import assert from "node:assert/strict";
import { test } from "node:test";
import { sendNewsletters } from "../src/newsletter.ts";
import { now, world } from "./world.ts";

const words = (l: string) => ({ subject: `Konu ${l}`, title: `Başlık ${l}`, body: `Bir <b>${l}</b>\n\nİki`, button: `Git ${l}` });
const TEXTS = JSON.stringify(Object.fromEntries(["tr", "en", "es", "ar", "ru"].map((l) => [l, words(l)])));

function list() {
  const w = world();
  const out: any[] = [];
  let send = async (m: any) => void out.push(m);
  (w.env as any).EMAIL = { send: (m: any) => send(m) };
  w.user("u1", "tr"); // u1@x.test
  const sub = (email: string, lang: string, token: string, status = "on") => w.raw.prepare("INSERT INTO subscribers (email, lang, token, status, created_at, asked_at) VALUES (?, ?, ?, ?, 1, 1)").run(email, lang, token.repeat(40), status);
  sub("u1@x.test", "tr", "a"); sub("b@x.test", "en", "b"); sub("c@x.test", "ar", "c"); sub("wait@x.test", "en", "d", "pending");
  const add = (o: { path?: string; audience?: string; lang?: string | null; test?: string; at?: number } = {}) =>
    Number(w.raw.prepare("INSERT INTO newsletters (texts, path, audience, lang, test_email, send_at, created_at) VALUES (?, ?, ?, ?, ?, ?, 1)").run(TEXTS, o.path ?? "readings/", o.audience ?? "all", o.lang ?? null, o.test ?? null, o.at ?? 1).lastInsertRowid);
  const row = (id: number) => w.raw.prepare("SELECT status, sent, failed, cursor FROM newsletters WHERE id = ?").get(id) as any;
  return { ...w, out, add, row, sending: (f: typeof send) => { send = f; } };
}

test("goes once to everybody who confirmed, in their language, with a way out and the sale's source", async () => {
  const w = list(), id = w.add({ path: "readings/?code=KIS25" });
  w.raw.exec("INSERT INTO campaigns (id, name, purpose, code, type, amount, audience, created_at) VALUES (1, 'Kış', 'other', 'KIS25', 'percent', 25, 'public', 1)");
  assert.equal(await sendNewsletters(w.env), 3);
  assert.equal(await sendNewsletters(w.env), 0);
  assert.deepEqual(w.out.map((m) => [m.to, m.subject]), [["u1@x.test", "Konu tr"], ["b@x.test", "Konu en"], ["c@x.test", "Konu ar"]]);
  const m = w.out[1];
  assert.match(m.text, /https:\/\/wizyclub\.com\/en\/readings\/\?code=KIS25&utm_source=newsletter&utm_campaign=n1/);
  assert.ok(m.html.includes(`https://api.wizyclub.com/news/leave?t=${"b".repeat(40)}`) && m.text.includes("/news/leave?t="));
  assert.equal(m.headers["List-Unsubscribe"], `<https://api.wizyclub.com/news/leave?t=${"b".repeat(40)}>`);
  assert.ok(m.html.includes("Bir &lt;b&gt;en&lt;/b&gt;"));
  assert.ok(w.out[2].html.includes('dir="rtl"'));
  assert.deepEqual({ ...w.row(id) }, { status: "sent", sent: 3, failed: 0, cursor: "c".repeat(40) });
});

test("a member's newsletter follows their profile's language, not the one the list was joined in", async () => {
  const w = list();
  w.raw.exec("UPDATE users SET lang = 'ar', contact_lang = 'es' WHERE id = 'u1'");
  w.add({ audience: "members", lang: "tr" }); assert.equal(await sendNewsletters(w.env), 0);
  w.raw.exec("DELETE FROM newsletters"); w.add({ audience: "members" });
  assert.equal(await sendNewsletters(w.env), 1);
  assert.deepEqual(w.out.map((m) => m.subject), ["Konu es"]);
});

test("waits for its time, keeps to its audience and language, and stops when cancelled", async () => {
  const w = list();
  w.add({ at: now() + 600 });
  assert.equal(await sendNewsletters(w.env), 0);
  w.add({ audience: "members" });
  assert.equal(await sendNewsletters(w.env), 1);
  w.add({ audience: "guests", lang: "en" });
  assert.equal(await sendNewsletters(w.env), 1);
  assert.deepEqual(w.out.map((m) => m.to), ["u1@x.test", "b@x.test"]);
  const id = w.add();
  assert.equal(await sendNewsletters(w.env, now(), 2), 2);
  w.raw.prepare("UPDATE newsletters SET status = 'cancelled' WHERE id = ?").run(id);
  assert.equal(await sendNewsletters(w.env, now(), 2), 0);
});

test("buyers: an order of a guest or a member, whatever the letters' case", async () => {
  const w = list();
  w.raw.exec("INSERT INTO orders (id, user_id, email, status, currency, total, lines, paid_at, updated_at) VALUES ('pay_1', NULL, 'B@x.test', 'paid', 'usd', 10, '[]', 1, 1), ('pay_2', 'u1', NULL, 'paid', 'usd', 10, '[]', 1, 1)");
  w.add({ audience: "buyers" });
  assert.equal(await sendNewsletters(w.env), 2);
  assert.deepEqual(w.out.map((m) => m.to), ["u1@x.test", "b@x.test"]);
});

test("one bad address is passed by; at the sending limit the rest waits and nobody is skipped or written to twice", async () => {
  const w = list(), id = w.add();
  let day = false;
  w.sending(async (m) => {
    if (m.to === "u1@x.test") throw new Error("recipient suppressed");
    if (!day && m.to === "c@x.test") throw Object.assign(new Error("too many"), { code: "E_DAILY_LIMIT_EXCEEDED" });
    w.out.push(m);
  });
  assert.equal(await sendNewsletters(w.env), 1);
  assert.equal(w.row(id).status, "scheduled");
  day = true;
  assert.equal(await sendNewsletters(w.env), 1);
  assert.deepEqual(w.out.map((m) => m.to), ["b@x.test", "c@x.test"]);
  assert.deepEqual([w.row(id).status, w.row(id).sent, w.row(id).failed], ["sent", 2, 1]);
});

test("a coupon that is over is not offered; a try goes to one address and leaves no row", async () => {
  const w = list(), id = w.add({ path: "readings/?code=ESKI10" });
  assert.equal(await sendNewsletters(w.env), 0);
  assert.equal(w.row(id).status, "expired");
  const t = w.add({ audience: "test", test: "owner@x.test", lang: "ru" });
  await sendNewsletters(w.env);
  assert.deepEqual(w.out.map((m) => [m.to, m.subject]), [["owner@x.test", "Konu ru"]]);
  assert.equal(w.row(t), undefined);
});
