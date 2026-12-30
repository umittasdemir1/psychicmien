// Accounts through the real routes (#32): the emailed code and its limits, the password's lock, Google, requests from
// other sites, "Download my data", and that a deleted account leaves nothing behind.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { forgetAnswers } from "../src/orders.ts";
import { DAY, now, world } from "./world.ts";

const API = "https://api.wizyclub.com", SITE = "https://wizyclub.com";
const TERMS = "terms/tr/2026-12-26 privacy/tr/2026-12-26 signup/tr/0123abcd";
const MAIL = "ayse@x.test";
type World = ReturnType<typeof world>;

/** A browser: it keeps its cookies, and has an address of its own (the limits count by address). */
let ip = 0;
function browser(x: World) {
  const jar = new Map<string, string>(), from = `10.0.0.${++ip}`;
  Object.assign(x.env as object, { GOOGLE_CLIENT_ID: "gid", GOOGLE_CLIENT_SECRET: "gsecret" });
  const go = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const res: Response = await x.raw_run(new Request(API + path, {
      method, headers: { origin: SITE, "cf-connecting-ip": from, cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "), ...(method === "GET" ? {} : { "content-type": "application/json" }), ...headers },
      ...(method === "GET" ? {} : { body: JSON.stringify(body ?? {}) }),
    }));
    for (const c of res.headers.getSetCookie()) { const [, k, v] = c.match(/^([^=]+)=([^;]*)/)!; if (v) jar.set(k, v); else jar.delete(k); }
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    return { status: res.status, body: data, code: data?.error?.code as string | undefined, to: res.headers.get("location") ?? "", headers: res.headers };
  };
  return { jar, go, post: (p: string, b?: unknown) => go("POST", p, b), get: (p: string) => go("GET", p) };
}
const codeIn = (x: World) => x.mails.at(-1)!.text.match(/\b\d{6}\b/)![0];
const wrong = (code: string) => String((Number(code) + 1) % 1_000_000).padStart(6, "0");
/** The minute between two codes has gone by. */
const later = (x: World) => { for (const [k, v] of x.kv) if (k.startsWith("code:")) x.kv.set(k, JSON.stringify({ ...JSON.parse(v), sent: now() - 61 })); };
async function join(x: World, b = browser(x), email = MAIL) {
  await b.post("/auth/start", { email, lang: "tr" });
  await b.post("/auth/verify", { code: codeIn(x) });
  const r = await b.post("/auth/finish", { birthDate: "1990-05-05", firstName: "Ayşe", terms: TERMS, lang: "tr", news: true });
  assert.equal(r.status, 200);
  return { b, id: r.body.user.id as string };
}
const users = (x: World) => (x.raw.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number }).n;

test("a new address: code, details, account; under 18, without the terms or without the code there is none", async () => {
  const x = world(), b = browser(x);
  assert.equal((await b.post("/auth/start", { email: "not an email" })).code, "BAD_EMAIL");
  assert.equal((await b.post("/auth/start", { email: ` ${MAIL.toUpperCase()} `, lang: "tr" })).body.kind, "signup");
  assert.equal(x.mails.at(-1)!.to, MAIL);
  const ok = { birthDate: "1990-05-05", terms: TERMS };
  assert.equal((await b.post("/auth/finish", ok)).code, "NO_STEP"); // the code not typed yet
  assert.equal((await b.post("/auth/verify", { code: codeIn(x) })).body.next, "details");
  assert.equal((await b.post("/auth/finish", { ...ok, birthDate: `${new Date().getUTCFullYear() - 17}-01-01` })).code, "TOO_YOUNG");
  assert.equal((await b.post("/auth/finish", { ...ok, birthDate: "1990-02-31" })).code, "BAD_DATE");
  assert.equal((await b.post("/auth/finish", { birthDate: ok.birthDate })).code, "NO_TERMS");
  assert.equal(users(x), 0);
  assert.equal((await b.post("/auth/finish", ok)).status, 200);
  assert.equal((await b.get("/me")).body.user.email, MAIL);
  assert.equal((await browser(x).get("/me")).body.user, null); // another browser is nobody
  await b.post("/auth/logout");
  assert.equal((await b.get("/me")).body.user, null);
});

test("the language asked for while joining is the member's own, apart from the site's", async () => {
  const x = world(), b = browser(x);
  await b.post("/auth/start", { email: MAIL, lang: "ar" });
  await b.post("/auth/verify", { code: codeIn(x) });
  const r = await b.post("/auth/finish", { birthDate: "1990-05-05", terms: TERMS, lang: "ar", contactLang: "tr", news: true });
  assert.deepEqual([r.body.user.lang, r.body.user.contactLang], ["ar", "tr"]);
  assert.equal((x.raw.prepare("SELECT lang FROM subscribers").get() as { lang: string }).lang, "tr");
  await b.post("/account/lang", { lang: "en" }); // the menu's language changes the screen only
  assert.deepEqual((({ lang, contactLang }) => [lang, contactLang])((await b.get("/me")).body.user), ["en", "tr"]);
});

test("a code works once, in the browser that asked, for ten minutes, and dies at the fifth wrong try", async () => {
  const x = world(); await join(x);
  const b = browser(x);
  assert.equal((await b.post("/auth/start", { email: MAIL })).body.kind, "login");
  const code = codeIn(x);
  assert.equal((await browser(x).post("/auth/verify", { code })).code, "NO_STEP");
  const first = await b.post("/auth/verify", { code: wrong(code) });
  assert.deepEqual([first.code, first.body.error.left], ["BAD_CODE", 4]);
  for (let i = 0; i < 3; i++) assert.equal((await b.post("/auth/verify", { code: wrong(code) })).code, "BAD_CODE");
  assert.equal((await b.post("/auth/verify", { code: wrong(code) })).code, "CODE_EXPIRED");
  assert.equal((await b.post("/auth/verify", { code })).code, "CODE_EXPIRED"); // the right one, too late

  const c = browser(x); await c.post("/auth/start", { email: MAIL });
  const next = codeIn(x);
  assert.equal(x.kv.get(`ttl:code:login:${MAIL}`), 600);
  assert.ok(![...x.kv.values()].some((v) => typeof v === "string" && v.includes(next)), "the code itself is never kept");
  assert.equal((await c.post("/auth/verify", { code: next })).status, 200);
  c.jar.delete("auth"); await c.post("/auth/start", { email: MAIL }); // its code was used up: a new one goes out
  assert.equal((await c.post("/auth/verify", { code: next })).code, "BAD_CODE");
});

test("one code a minute, ten a day for an address, five a minute from one place", async () => {
  const x = world(), b = browser(x);
  await b.post("/auth/start", { email: MAIL }); await b.post("/auth/start", { email: MAIL });
  assert.equal(x.mails.length, 1);
  assert.equal((await b.post("/auth/resend")).code, "CODE_WAIT");
  for (let i = 0; i < 9; i++) { later(x); assert.equal((await browser(x).post("/auth/start", { email: MAIL })).status, 200); }
  later(x);
  assert.equal((await browser(x).post("/auth/start", { email: MAIL })).code, "CODE_LIMIT");
  assert.equal(x.mails.length, 10);
  const many = browser(x), got: (string | undefined)[] = [];
  for (let i = 0; i < 6; i++) got.push((await many.post("/auth/start", { email: `n${i}@x.test` })).code);
  assert.equal(got.at(-1), "RATE_LIMITED"); assert.ok(got.slice(0, 5).every((c) => !c));
});

test("a password: five wrong ones lock it, a new browser needs the code too, a new password signs the others out", async () => {
  const x = world(), { b } = await join(x);
  await b.post("/auth/reset/code", { email: MAIL });
  assert.equal((await b.post("/auth/reset/finish", { email: MAIL, code: codeIn(x), password: "short1" })).code, "WEAK_PASSWORD");
  const other = browser(x); later(x); await other.post("/auth/start", { email: MAIL }); await other.post("/auth/verify", { code: codeIn(x) });
  later(x); await b.post("/auth/reset/code", { email: MAIL });
  assert.equal((await b.post("/auth/reset/finish", { email: MAIL, code: codeIn(x), password: "gizli-sifre-1" })).status, 200);
  assert.equal((await other.get("/me")).body.user, null);
  assert.equal((await b.get("/me")).body.user.hasPassword, true);
  assert.ok(!JSON.stringify(x.raw.prepare("SELECT * FROM users").all()).includes("gizli-sifre-1"));

  await b.post("/auth/logout"); // this browser is known: the password is enough
  assert.equal((await b.post("/auth/login", { email: MAIL, password: "gizli-sifre-1" })).body.user.email, MAIL);
  later(x);
  const fresh = await browser(x).post("/auth/login", { email: MAIL, password: "gizli-sifre-1" });
  assert.deepEqual([fresh.body.kind, fresh.body.user], ["login", undefined]); // asks for the code
  for (const email of [MAIL, "nobody@x.test"]) { // the same answers whether there is an account or not
    const t = browser(x), got: (string | undefined)[] = [];
    for (let i = 0; i < 5; i++) got.push((await t.post("/auth/login", { email, password: "yanlis-1" })).code);
    assert.deepEqual(got, ["BAD_LOGIN", "BAD_LOGIN", "BAD_LOGIN", "BAD_LOGIN", "LOCKED"]);
    assert.equal((await t.post("/auth/login", { email, password: "gizli-sifre-1" })).code, "LOCKED");
  }
  const before = x.mails.length; // a forgotten password says nothing about who has an account
  assert.deepEqual((await browser(x).post("/auth/reset/code", { email: "nobody@x.test" })).body, { ok: true, seconds: 600 });
  assert.equal(x.mails.length, before);
});

/** Google's answer to the code: who came back. */
const google = (x: World, claims: object) => {
  const id = { sub: "g-1", email: MAIL, email_verified: true, aud: "gid", given_name: "Ayşe", ...claims };
  x.w.other = (url: string) => (url.startsWith("https://oauth2.googleapis.com/token") ? Response.json({ id_token: `h.${Buffer.from(JSON.stringify(id)).toString("base64url")}.s` }) : null);
};
const toGoogle = async (b: ReturnType<typeof browser>, query = "") => new URL((await b.get(`/auth/google?back=/tr/${query}`)).to).searchParams.get("state")!;

test("Google: only the browser that left may come back, once, with a verified email", async () => {
  const x = world(), b = browser(x); google(x, {});
  const state = await toGoogle(b);
  assert.match((await browser(x).get(`/auth/google/callback?code=c&state=${state}`)).to, /auth_error=OAUTH_STATE/); // someone else's link
  assert.match((await b.get(`/auth/google/callback?code=c&state=${"0".repeat(32)}`)).to, /auth_error=OAUTH_STATE/);
  const again = await toGoogle(b);
  assert.equal((await b.get(`/auth/google/callback?code=c&state=${again}`)).to, `${SITE}/tr/?auth_step=details`);
  assert.match((await b.get(`/auth/google/callback?code=c&state=${again}`)).to, /OAUTH_STATE/); // used up
  assert.equal(users(x), 0);
  assert.equal((await b.post("/auth/finish", { birthDate: "1990-05-05", terms: TERMS })).status, 200);
  assert.equal((x.raw.prepare("SELECT subject FROM oauth_links").get() as any).subject, "g-1");

  for (const bad of [{ email_verified: false }, { aud: "another-app" }]) {
    google(x, bad); const t = browser(x);
    assert.match((await t.get(`/auth/google/callback?code=c&state=${await toGoogle(t)}`)).to, /OAUTH_FAILED/);
    assert.equal((await t.get("/me")).body.user, null);
  }
  const t = browser(x); // "Cancel" at Google, and a way back that is not ours
  assert.equal((await t.get(`/auth/google/callback?error=access_denied&state=${await toGoogle(t)}`)).to, `${SITE}/tr/`);
  const evil = new URL((await t.get("/auth/google?back=//evil.example/")).to).searchParams.get("state");
  assert.equal((await t.get(`/auth/google/callback?state=${evil}`)).to, `${SITE}/`);
});

test("Google signs in the account it is linked to; one tied to another member is not taken over", async () => {
  const x = world(), { b } = await join(x); google(x, {});
  const t = browser(x);
  assert.match((await t.get(`/auth/google/callback?code=c&state=${await toGoogle(t)}`)).to, /auth_signed_in=google/);
  assert.equal((await t.get("/me")).body.user.email, MAIL);
  const { b: second } = await join(x, browser(x), "can@x.test");
  assert.match((await second.get(`/auth/google/callback?code=c&state=${await toGoogle(second, "&link=1")}`)).to, /LINK_TAKEN/);
  x.raw.exec("UPDATE users SET twofa = 1"); later(x);
  const asked = browser(x); // a member who wants the code every time is asked for it here too
  assert.match((await asked.get(`/auth/google/callback?code=c&state=${await toGoogle(asked)}`)).to, /auth_step=code/);
  assert.equal((await asked.get("/me")).body.user, null);
  assert.equal((await b.post("/account/unlink", { provider: "google" })).body.links.length, 0);
});

/** Facebook's and Microsoft's answers: who came back. */
const others = (x: World, who: { email?: string; sub?: string }) => {
  Object.assign(x.env as object, { FACEBOOK_CLIENT_ID: "fid", FACEBOOK_CLIENT_SECRET: "fs", MICROSOFT_CLIENT_ID: "mid", MICROSOFT_CLIENT_SECRET: "ms" });
  const claims = { sub: who.sub ?? "s-1", aud: "mid", email: who.email, name: "Ayşe Nur Kaya" };
  x.w.other = (url: string) =>
    url.startsWith("https://graph.facebook.com/v27.0/oauth/access_token?") ? Response.json({ access_token: "t" })
    : url.startsWith("https://graph.facebook.com/v27.0/me?") ? Response.json({ id: who.sub ?? "s-1", email: who.email, first_name: "Ayşe", last_name: "Kaya" })
    : url.startsWith("https://login.microsoftonline.com/common/oauth2/v2.0/token") ? Response.json({ id_token: `h.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.s` }) : null;
};
const comeBack = async (b: ReturnType<typeof browser>, p: string, query = "") => {
  const state = new URL((await b.get(`/auth/${p}?back=/tr/${query}`)).to).searchParams.get("state");
  return (await b.get(`/auth/${p}/callback?code=c&state=${state}`)).to;
};

for (const p of ["facebook", "microsoft"]) {
  test(`${p}: its email alone opens no account; the code to that email does, once`, async () => {
    const x = world(), { id } = await join(x); later(x); others(x, { email: MAIL });
    const thief = browser(x); // says it is ayse@x.test, but cannot read her email
    assert.match(await comeBack(thief, p), /auth_step=code/);
    assert.equal((await thief.get("/me")).body.user, null);
    assert.notEqual((await thief.post("/auth/verify", { code: wrong(codeIn(x)) })).status, 200);
    assert.equal((await thief.post("/auth/finish", { birthDate: "1990-05-05", terms: TERMS })).code, "NO_STEP");
    assert.equal((x.raw.prepare("SELECT COUNT(*) AS n FROM oauth_links").get() as { n: number }).n, 0);
    later(x);
    const own = browser(x);
    assert.match(await comeBack(own, p), /auth_step=code/);
    assert.equal((await own.post("/auth/verify", { code: codeIn(x) })).body.user.id, id);
    const sent = x.mails.length, next = browser(x); // linked now: no code, even if the email there changes
    others(x, { email: "new@x.test" });
    assert.match(await comeBack(next, p), new RegExp(`auth_signed_in=${p}`));
    assert.equal((await next.get("/me")).body.user.id, id);
    assert.equal(x.mails.length, sent);
  });
  test(`${p}: a new member; without an email there is only linking; a state of another provider is refused`, async () => {
    const x = world(), b = browser(x); others(x, { email: "can@x.test" });
    assert.match(await comeBack(b, p, "&news=1"), /auth_step=code/);
    assert.equal((await b.post("/auth/verify", { code: codeIn(x) })).body.next, "details");
    assert.equal((await b.get("/me")).body.pending.firstName, "Ayşe");
    assert.equal((await b.post("/auth/finish", { birthDate: "1990-05-05", terms: TERMS })).status, 200);
    assert.deepEqual({ ...(x.raw.prepare("SELECT provider, subject FROM oauth_links").get() as object) }, { provider: p, subject: "s-1" });
    others(x, { sub: "s-2" });
    assert.match(await comeBack(browser(x), p), /OAUTH_FAILED/);
    const { b: m } = await join(x, browser(x), "mia@x.test");
    assert.match(await comeBack(m, p, "&link=1"), new RegExp(`auth_linked=${p}`));
    const state = await toGoogle(b);
    assert.match((await b.get(`/auth/${p}/callback?code=c&state=${state}`)).to, /OAUTH_STATE/);
  });
}
test("a provider without its keys is off", async () => {
  const x = world();
  assert.match((await browser(x).get("/auth/facebook?back=/tr/")).to, /auth_error=NOT_READY/);
});

test("only our site may change anything, and only with JSON", async () => {
  const x = world(), { b } = await join(x);
  for (const origin of ["https://evil.example", "https://wizyclub.com.evil.example", "null"]) {
    const r = await b.go("POST", "/account/news", { news: false }, { origin });
    assert.deepEqual([r.status, r.code, r.headers.get("access-control-allow-origin")], [403, "BAD_ORIGIN", null]);
  }
  assert.equal((await b.go("POST", "/account/news", {}, { "content-type": "text/plain" })).status, 415);
  assert.equal((await b.get("/me")).body.user.news, true);
  assert.equal((await b.go("GET", "/me/export", undefined, { origin: "https://evil.example" })).headers.get("access-control-allow-origin"), null);
});

/** A member with something in every table that knows members. */
async function full(x: World) {
  const { b, id } = await join(x), t = now();
  x.raw.exec(`
    INSERT INTO oauth_links (provider, subject, user_id, email, linked_at) VALUES ('google', 'g-9', '${id}', '${MAIL}', ${t});
    INSERT INTO member_items (user_id, kind, product_id, added_at) VALUES ('${id}', 'fav', 900001, ${t});
    INSERT INTO cart_lines (user_id, line_key, product_id, qty, answers, pos) VALUES ('${id}', 'k', 900001, 1, '{"questions":"SEPETSORUSU"}', 0);
    INSERT INTO orders (id, user_id, email, status, currency, total, usd_total, lines, details, paid_at, updated_at) VALUES ('pay_1', '${id}', '${MAIL}', 'paid', 'try', 225, 5, '[{"id":900001,"qty":1}]', '[{"questions":"SIPARISSORUSU"}]', ${t}, ${t});
    INSERT INTO refund_requests (order_id, user_id, reason, note, status, created_at) VALUES ('pay_1', '${id}', 'other', 'IADENOTU', 'open', ${t});
    INSERT INTO coupons (whop_id, code, type, amount, created_at) VALUES ('promo_1', 'KUPONUM', 'percent', 10, ${t});
    INSERT INTO member_coupons (user_id, whop_id, given_at) VALUES ('${id}', 'promo_1', ${t});
    INSERT INTO coupon_hidden (user_id, whop_id, hidden_at) VALUES ('${id}', 'promo_1', ${t});
    INSERT INTO push_subs (id, endpoint, p256dh, auth, user_id, lang, tz, created_at, updated_at) VALUES (1, 'https://push.example/GIZLIADRES', 'k', 'a', '${id}', 'tr', 'Europe/Istanbul', ${t}, ${t});
    INSERT INTO note_marks (user_id, note, mark, at) VALUES ('${id}', 'c1', 'read', ${t});
    INSERT INTO order_texts (order_id, item, user_id, lang, text, sent_at) VALUES ('pay_1', 0, '${id}', 'tr', 'GONDERILENOKUMA', ${t});
    INSERT INTO installs (id, kind, user_id, at) VALUES ('device-1', 'ios', '${id}', ${t});
    INSERT INTO daily_notes (user_id, sign, title, body, at) VALUES ('${id}', 'taurus', 'BURCBASLIK', 'x', ${t});
    INSERT INTO memberships (id, user_id, tier, status, period_start, period_end, profile, synced_at, created_at) VALUES ('mem_1', '${id}', 'plus', 'canceled', ${t - 40 * DAY}, ${t - 10 * DAY}, NULL, ${t}, ${t});
    INSERT INTO membership_payments (id, membership_id, user_id, usd, refunded, paid_at, updated_at) VALUES ('pay_2', 'mem_1', '${id}', 14.99, 0, ${t}, ${t});
    INSERT INTO credits (id, user_id, membership_id, tier, status, given_at) VALUES ('mem_1:1:0', '${id}', 'mem_1', 'plus', 'ended', ${t});
    INSERT INTO member_codes (whop_id, user_id, code, percent, expires_at) VALUES ('promo_2', '${id}', 'UYEKODU', 15, ${t});`);
  return { b, id };
}
/** The tables that name a member. */
const memberTables = (x: World) => (x.raw.prepare("SELECT m.name FROM sqlite_master m WHERE m.type = 'table' AND EXISTS (SELECT 1 FROM pragma_table_info(m.name) WHERE name = 'user_id')").all() as { name: string }[]).map((r) => r.name);

test("the data a member downloads has everything of theirs and none of our keys", async () => {
  const x = world(), { b } = await full(x);
  await join(x, browser(x), "baska@x.test");
  const r = await b.get("/me/export");
  assert.equal(r.status, 200); assert.match(r.headers.get("content-disposition")!, /attachment/);
  const all = JSON.stringify(r.body);
  for (const word of [MAIL, "Ayşe", "SEPETSORUSU", "SIPARISSORUSU", "IADENOTU", "GONDERILENOKUMA", "KUPONUM", "UYEKODU", "BURCBASLIK", "Compass Reading", TERMS]) assert.ok(all.includes(word), word);
  for (const word of ["baska@x.test", "GIZLIADRES", "pbkdf2", "g-9", ...(x.raw.prepare("SELECT token_hash AS t FROM auth_sessions").all() as any[]).map((s) => s.t)]) assert.ok(!all.includes(word), `leaks ${word}`);
  assert.equal((await browser(x).get("/me/export")).code, "SIGNED_OUT");
  // a table added later must be in the file too (or be named here, with why not)
  const written = readFileSync(new URL("../src/export.ts", import.meta.url), "utf8"), ours = ["coupon_hidden" /* only which coupons are off their list */];
  for (const table of memberTables(x)) assert.ok(ours.includes(table) || written.includes(` ${table} `), `${table} is not in "Download my data"`);
});

test("a member who is a partner: the name is in the account on every device, in their data, and gone with the switch", async () => {
  const x = world(), { b, id } = await join(x), base = globalThis.fetch;
  globalThis.fetch = (async (input: string, init: any = {}) => (String(input).includes("/affiliates") ? Response.json({ id: "aff_1", user: { username: "AyseWhop" } }) : base(input, init))) as never;
  const kept = () => (x.raw.prepare("SELECT partner FROM users WHERE id = ?").get(id) as { partner: string | null }).partner;
  const guest = await browser(x).post("/partners/join", { whop: "aysewhop" });
  assert.deepEqual(guest.body, { ok: true, name: "AyseWhop" }); assert.equal(kept(), null); // a guest's name is nobody's account's
  const r = await b.post("/partners/join", { whop: "aysewhop" });
  assert.equal(r.body.user.partner, "AyseWhop"); assert.equal(kept(), "AyseWhop");
  assert.equal((await b.get("/me")).body.user.partner, "AyseWhop");
  assert.equal((await b.get("/me/export")).body.profile.partner, "AyseWhop");
  assert.equal((await b.post("/partners/leave")).body.user.partner, null); assert.equal(kept(), null);
  assert.equal((await browser(x).post("/partners/leave")).code, "SIGNED_OUT");
});

test("a deleted account: only with the code, and nothing names the member any more", async () => {
  const x = world(), { b, id } = await full(x), other = browser(x);
  later(x); await other.post("/auth/start", { email: MAIL }); await other.post("/auth/verify", { code: codeIn(x) });
  await b.post("/account/delete/code");
  const code = codeIn(x);
  assert.equal((await b.post("/account/delete", { code: wrong(code) })).code, "BAD_CODE");
  assert.equal((await b.post("/account/delete", {})).code, "BAD_CODE"); assert.equal(users(x), 1);
  for (const table of memberTables(x)) assert.ok((x.raw.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id = ?`).get(id) as any).n > 0, `${table}: the test member has nothing in it`);
  assert.equal((await b.post("/account/delete", { code })).status, 200);
  assert.equal(users(x), 0);
  for (const table of memberTables(x)) assert.equal((x.raw.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id = ?`).get(id) as any).n, 0, table);
  assert.equal((x.raw.prepare("SELECT COUNT(*) AS n FROM subscribers").get() as any).n, 0);
  assert.equal((x.raw.prepare("SELECT COUNT(*) AS n FROM orders").get() as any).n, 1); // the sale stays, without the member
  for (const t of [b, other]) assert.equal((await t.get("/me")).body.user, null);
  const back = browser(x); await back.post("/auth/start", { email: MAIL });
  assert.equal((await back.get("/me")).body.pending.kind, "signup"); // the address is new again
});

test("the installed app: a device counts once, a member's is theirs, and stays counted without them", async () => {
  const x = world(), b = browser(x), id = "0123abcd-0000-4000-8000-000000000000";
  const rows = () => x.raw.prepare("SELECT kind, lang, user_id FROM installs").all().map((r) => ({ ...r }));
  assert.equal((await b.post("/app/open", { id: "x", kind: "ios" })).code, "BAD_REQUEST");
  assert.equal((await b.post("/app/open", { id, kind: "ios", lang: "tr" })).body.member, false);
  assert.deepEqual(rows(), [{ kind: "ios", lang: "tr", user_id: null }]);
  const me = await join(x, b);
  assert.equal((await b.post("/app/open", { id, kind: "ios", lang: "tr" })).body.member, true);
  assert.deepEqual(rows(), [{ kind: "ios", lang: "tr", user_id: me.id }]);
  assert.equal((await b.get("/me/export")).body.installedApps[0].device, "ios");
});

test("a reading sent is open on its order for 30 days, for its own member only, then deleted", async () => {
  const x = world(), { b } = await full(x), id = "pay_abcdef12";
  x.raw.exec(`INSERT INTO orders (id, user_id, email, status, currency, total, usd_total, lines, paid_at, updated_at, method) SELECT '${id}', user_id, email, status, currency, total, usd_total, lines, paid_at, updated_at, 'card' FROM orders WHERE id = 'pay_1'; UPDATE order_texts SET order_id = '${id}'`);
  const open = async (who: typeof b) => (await who.get(`/orders/one?id=${id}`)).body;
  assert.equal((await open(b)).order.readings[0].text, "GONDERILENOKUMA");
  const other = await join(x, browser(x), "baska@x.test");
  assert.equal((await open(other.b)).error.code, "NOT_FOUND");
  x.raw.exec(`UPDATE order_texts SET sent_at = ${now() - 30 * DAY}`);
  assert.deepEqual((await open(b)).order.readings, []);
  await forgetAnswers(x.env);
  assert.equal((x.raw.prepare("SELECT COUNT(*) AS n FROM order_texts").get() as any).n, 0);
});
