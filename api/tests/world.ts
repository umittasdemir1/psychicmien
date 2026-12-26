// The members API on the real schema (every migration, in node:sqlite) with stand-ins for KV, email and Whop.
import { createHash, createHmac } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { afterEach } from "node:test";
import api from "../src/index.ts";
import { orderTag } from "../src/store.ts";

export const DAY = 86400, SITE = "https://wizyclub.com";
const real = globalThis.fetch;
afterEach(() => { globalThis.fetch = real; });
export const iso = (s: number) => new Date(s * 1000).toISOString();
export const now = () => Math.floor(Date.now() / 1000);

export function world() {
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
  const kv = new Map<string, any>();
  const mails: { to: string; subject: string; text: string }[] = [];
  const env = {
    DB, KV: {
      get: async (k: string, as?: string) => { const v = kv.get(k) ?? null; return as === "json" && v !== null ? JSON.parse(v) : v; },
      getWithMetadata: async (k: string) => ({ value: kv.get(k) ?? null, metadata: { type: "image/png" } }),
      put: async (k: string, v: any, o?: { expirationTtl?: number }) => { kv.set(k, v); if (k.startsWith("code:")) kv.set(`ttl:${k}`, o?.expirationTtl); }, delete: async (k: string) => void kv.delete(k),
    },
    EMAIL: { send: async (m: any) => void mails.push(m) }, SITE_ORIGIN: SITE, SESSION_SECRET: "s", WHOP_API_KEY: "k", WHOP_WEBHOOK_SECRET: "ws_x",
    MAIL_FROM: "n@x", MAIL_NAME: "WizyClub", ORDERS_EMAIL: "orders@x",
  } as never;

  // Whop: its records, what it was asked to change, and what it refuses
  const w = { members: new Map<string, any>(), payments: new Map<string, any>(), calls: [] as string[], refuse: 0, other: null as null | ((url: string) => Response | null) };
  globalThis.fetch = (async (input: string, init: any = {}) => {
    const other = w.other?.(String(input)); // what a test answers itself (Google)
    if (other) return other;
    const path = String(input).replace("https://api.whop.com/api/v1", ""), method = init.method ?? "GET", b = init.body ? JSON.parse(init.body) : {};
    if (method !== "GET") { w.calls.push(`${method} ${path} ${JSON.stringify(b)}`); if (w.refuse) return new Response("no", { status: w.refuse }); }
    const [, kind, id, act] = path.split("/");
    if (path.startsWith("/payments?")) { // as Whop's list: the open ones of a membership, without their link
      const of = new URL(path, "https://x").searchParams.get("membership_id");
      return Response.json({ data: [...w.payments.values()].filter((p) => p.membership_id === of && !p.paid_at).map((p) => ({ ...p, recovery_url: null })) });
    }
    if (kind === "payments") return w.payments.has(id) ? Response.json(w.payments.get(id)) : new Response("", { status: 404 });
    if (kind === "promo_codes") return Response.json({ id: `promo_${w.calls.length}` });
    const m = w.members.get(id);
    if (!m) return new Response("", { status: 404 });
    if (method === "PATCH") Object.assign(m, b);
    if (act === "cancel") m.status = "canceled";
    if (act === "apply_promo_code") Object.assign(m, { promo_code_id: "promo_s", renewal_price: { amount: "11.99" } });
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
  const raw_run = async (req: Request) => { const r = (await (api as any).fetch(req, env, ctx)) as Response; await Promise.all(waits.splice(0)); return r; };
  const run = async (req: Request) => { const r = await raw_run(req); return { status: r.status, body: (await r.json()) as any }; };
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
  return { raw, env, kv, raw_run, w, mails, user, call, event, member, pay, credits, row };
}
export const U1 = "11111111-1111-4111-8111-111111111111", U2 = "22222222-2222-4222-8222-222222222222";

