/**
 * What members and buyers accepted, kept as proof in consents (on account deletion the rows stay without the member,
 * as the newsletter's):
 *   'terms'  the terms of service and privacy policy: at sign-up (account.ts finish), or later (POST /account/terms)
 *   'order'  the terms, refund and delivery policies, ticked before paying for readings or a membership; ref = the payment (webhook.ts)
 * Each names the texts as the site showed them, and the sentence beside the box:
 * "terms/tr/2026-12-18 privacy/tr/2026-12-20 signup/tr/0123abcd" (page/language/updated, box/language/hash of its words).
 * With it, who accepted and from where: the name, the IP address and its approximate place, the browser's user agent
 * (for an order, as Whop saw them at the payment). The texts and sentences themselves, as the site served them
 * (/data/legal-{lang}.json), are kept once each in legal_texts, so an agreement shows exactly what was accepted.
 *
 *   GET  /account/agreements      the member's acceptances, newest first (Your account › Agreements)
 *   GET  /account/agreement?id=   one of them as a document: the sentence, the texts, who, when, from where
 *   POST /account/terms           { version }: the member accepts the terms and privacy policy (members from before)
 */
import { signedIn } from "./auth.ts";
import { fail, json, sha256, type Ctx } from "./http.ts";
import { recordPayment } from "./webhook.ts";

const PAGES = ["privacy", "terms", "disclaimer", "refunds", "delivery"] as const;
const TEXT = /^(privacy|terms|disclaimer|refunds|delivery)\/(en|es|tr|ar|ru)\/(\d{4}-\d{2}-\d{2})$/;
const BOX = /^(checkout|membership|signup)\/(en|es|tr|ar|ru)\/([0-9a-f]{8})$/;

/**
 * The texts named in `v` if it names each of `need` (and at most the one sentence of `box`), else null. Pages opened
 * before 2026-12-21 name no sentence: their acceptance is kept all the same.
 */
export function versionsOf(v: unknown, need: (typeof PAGES)[number][], box: "checkout" | "membership" | "signup"): string | null {
  if (typeof v !== "string" || v.length > 300) return null;
  const parts = v.trim().split(/\s+/);
  const texts = parts.filter((p) => TEXT.test(p));
  const boxes = parts.filter((p) => BOX.test(p));
  if (!texts.length || texts.length > PAGES.length || texts.length + boxes.length !== parts.length) return null;
  if (boxes.length > 1 || (boxes[0] && !boxes[0].startsWith(`${box}/`))) return null;
  const pages = new Set(texts.map((p) => p.split("/")[0]));
  return need.every((p) => pages.has(p)) && pages.size === texts.length ? parts.join(" ") : null;
}

/** Who accepted, and from where. */
export type Signer = { name: string | null; ip: string | null; place: string | null; device: string | null };

/** The signer of a request to this API (sign-up, POST /account/terms): Cloudflare's view of the visitor. */
export function signerOf(c: Ctx, name: string | null): Signer {
  const cf = c.req.cf as { city?: string; country?: string } | undefined;
  return {
    name,
    ip: c.req.headers.get("cf-connecting-ip"),
    place: [cf?.city, cf?.country].filter(Boolean).join(", ") || null,
    device: c.req.headers.get("user-agent")?.slice(0, 500) ?? null,
  };
}

export const fullName = (first: string | null | undefined, last: string | null | undefined) => [first, last].filter(Boolean).join(" ") || null;

/**
 * An acceptance, as a new row. With `ref` (a payment) it is written once, however often the webhook comes; a later
 * call only fills what the first left empty (the member, the signer).
 */
export async function agreementRow(c: Ctx, a: { userId: string | null; email: string | null; kind: "terms" | "order"; version: string; lang: string; at: number; ref?: string } & Signer) {
  return c.env.DB.prepare(
    `INSERT INTO consents (user_id, email_hash, kind, granted, lang, text_version, at, ref, name, ip, place, device) VALUES (?1, ?2, ?3, 1, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
     ON CONFLICT (kind, ref) WHERE ref IS NOT NULL DO UPDATE SET user_id = COALESCE(consents.user_id, excluded.user_id),
       name = COALESCE(consents.name, excluded.name), ip = COALESCE(consents.ip, excluded.ip),
       place = COALESCE(consents.place, excluded.place), device = COALESCE(consents.device, excluded.device)`,
  ).bind(a.userId, await sha256((a.email ?? "").toLowerCase()), a.kind, a.lang, a.version, a.at, a.ref ?? null, a.name, a.ip, a.place, a.device);
}

type LegalFile = { pages: Record<string, { v: string; title: string; html: string }>; boxes: Record<string, { v: string; text: string }> };

/**
 * Keeps the texts and the sentence an acceptance names, as the site serves them now, each once. One whose version the
 * site no longer serves (it changed since) cannot be kept any more: the agreement then says it is not on record.
 */
export async function keepTexts(c: Ctx, lang: string, version: string) {
  const want = version.split(" ");
  const have = new Set((await c.env.DB.prepare(`SELECT v FROM legal_texts WHERE v IN (${want.map(() => "?").join(", ")})`)
    .bind(...want).all<{ v: string }>()).results.map((r) => r.v));
  const missing = want.filter((v) => !have.has(v));
  if (!missing.length || !/^(en|es|tr|ar|ru)$/.test(lang)) return;
  // /data/* is kept for good in browsers and caches: a new address each time reads the live file
  const r = await fetch(`${c.env.SITE_ORIGIN}/data/legal-${lang}.json?read=${Date.now()}`, { headers: { accept: "application/json" } });
  if (!r.ok) throw new Error(`legal-${lang}.json: HTTP ${r.status}`);
  const d = (await r.json()) as LegalFile;
  const found = [
    ...Object.values(d.pages).map((p) => ({ v: p.v, title: p.title as string | null, body: p.html })),
    ...Object.values(d.boxes).map((b) => ({ v: b.v, title: null, body: b.text })),
  ].filter((x) => missing.includes(x.v));
  if (!found.length) return;
  const at = Math.floor(Date.now() / 1000);
  await c.env.DB.batch(found.map((x) => c.env.DB.prepare("INSERT OR IGNORE INTO legal_texts (v, title, body, at) VALUES (?, ?, ?, ?)").bind(x.v, x.title, x.body, at)));
}

/** keepTexts after the answer has gone, never failing the request it follows. */
export const keepTextsLater = (c: Ctx, lang: string, version: string) =>
  c.ctx.waitUntil(keepTexts(c, lang, version).catch((e) => console.error("keepTexts", e instanceof Error ? e.message : String(e))));

type Row = { id: number; kind: string; lang: string; text_version: string; at: number; ref: string | null; name: string | null; ip: string | null; place: string | null; device: string | null };

export const getAgreements = signedIn(async (c, u) => {
  const rows = (await c.env.DB.prepare(
    "SELECT id, kind, at, ref FROM consents WHERE user_id = ? AND kind IN ('terms', 'order') ORDER BY at DESC, id DESC LIMIT 200",
  ).bind(u.id).all<{ id: number; kind: string; at: number; ref: string | null }>()).results;
  return json({ agreements: rows.map((r) => ({ id: r.id, kind: r.kind, at: r.at, order: r.ref })) });
});

export const getAgreement = signedIn(async (c, u) => {
  const id = Number(c.url.searchParams.get("id"));
  const read = () => c.env.DB.prepare("SELECT id, kind, lang, text_version, at, ref, name, ip, place, device FROM consents WHERE id = ? AND user_id = ? AND kind IN ('terms', 'order')")
    .bind(id, u.id).first<Row>();
  let row = Number.isInteger(id) && id > 0 ? await read() : null;
  if (!row) return fail("NOT_FOUND", "No such agreement.", 404);
  // an order accepted before the signer was kept: Whop still has who paid, from where and on what
  if (row.kind === "order" && row.ref && !row.ip) {
    try { await recordPayment(c, row.ref); row = (await read()) ?? row; } catch (e) { console.error("agreement signer", e instanceof Error ? e.message : String(e)); }
  }
  try { await keepTexts(c, row.lang, row.text_version); } catch (e) { console.error("keepTexts", e instanceof Error ? e.message : String(e)); }
  const parts = row.text_version.split(" ");
  const kept = new Map((await c.env.DB.prepare(`SELECT v, title, body FROM legal_texts WHERE v IN (${parts.map(() => "?").join(", ")})`)
    .bind(...parts).all<{ v: string; title: string | null; body: string }>()).results.map((t) => [t.v, t]));
  const box = parts.find((p) => BOX.test(p));
  return json({
    agreement: {
      id: row.id,
      kind: row.kind,
      at: row.at,
      order: row.ref,
      lang: row.lang,
      statement: box ? (kept.get(box)?.body ?? null) : null,
      texts: parts.filter((p) => TEXT.test(p)).map((v) => {
        const t = kept.get(v);
        return { v, page: v.split("/")[0], lang: v.split("/")[1], title: t?.title ?? null, html: t?.body ?? null };
      }),
      signer: { name: row.name ?? fullName(u.first_name, u.last_name), email: u.email, ip: row.ip, place: row.place, device: row.device },
    },
  });
});

export const acceptTerms = signedIn(async (c, u, b) => {
  const version = versionsOf(b.version, ["terms", "privacy"], "signup");
  if (!version) return fail("NO_TERMS", "Accept the terms of service and the privacy policy.", 400);
  const at = Math.floor(Date.now() / 1000);
  await c.env.DB.batch([
    await agreementRow(c, { userId: u.id, email: u.email, kind: "terms", version, lang: u.lang, at, ...signerOf(c, fullName(u.first_name, u.last_name)) }),
    c.env.DB.prepare("UPDATE users SET terms_at = ? WHERE id = ?").bind(at, u.id),
  ]);
  keepTextsLater(c, u.lang, version);
  return json({ ok: true });
});
