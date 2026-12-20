/**
 * What members and buyers accepted, kept as proof in consents (never changed; on account deletion the rows stay
 * without the member, as the newsletter's):
 *   'terms'  the terms of service and privacy policy: at sign-up (account.ts finish), or later (POST /account/terms)
 *   'order'  the terms, refund and delivery policies, ticked on the checkout page; ref = the payment (webhook.ts)
 * Each names the texts as the site showed them: "terms/tr/2026-12-18 privacy/tr/2026-12-20" (page/language/updated).
 *
 *   GET  /account/agreements   the member's accepted texts, newest first (Your account › Agreements)
 *   POST /account/terms        { version }: the member accepts the terms and privacy policy (members from before)
 */
import { signedIn } from "./auth.ts";
import { fail, json, sha256, type Ctx } from "./http.ts";

const PAGES = ["privacy", "terms", "disclaimer", "refunds", "delivery"] as const;
const TEXT = /^(privacy|terms|disclaimer|refunds|delivery)\/(en|es|tr|ar|ru)\/(\d{4}-\d{2}-\d{2})$/;

/** The texts named in `v` if it names each of `need`, else null. */
export function versionsOf(v: unknown, need: (typeof PAGES)[number][]): string | null {
  if (typeof v !== "string" || v.length > 300) return null;
  const parts = v.trim().split(/\s+/);
  if (!parts.length || parts.length > PAGES.length || !parts.every((p) => TEXT.test(p))) return null;
  const pages = new Set(parts.map((p) => p.split("/")[0]));
  return need.every((p) => pages.has(p)) && pages.size === parts.length ? parts.join(" ") : null;
}

/** An acceptance, as a new row; with `ref` (a payment) written once, however often the webhook comes. */
export async function agreementRow(c: Ctx, a: { userId: string | null; email: string | null; kind: "terms" | "order"; version: string; lang: string; at: number; ref?: string }) {
  return c.env.DB.prepare(
    "INSERT OR IGNORE INTO consents (user_id, email_hash, kind, granted, lang, text_version, at, ref) VALUES (?, ?, ?, 1, ?, ?, ?, ?)",
  ).bind(a.userId, await sha256((a.email ?? "").toLowerCase()), a.kind, a.lang, a.version, a.at, a.ref ?? null);
}

export const getAgreements = signedIn(async (c, u) => {
  const rows = (await c.env.DB.prepare(
    "SELECT kind, text_version, at, ref FROM consents WHERE user_id = ? AND kind IN ('terms', 'order') ORDER BY at DESC, id DESC LIMIT 200",
  ).bind(u.id).all<{ kind: string; text_version: string; at: number; ref: string | null }>()).results;
  return json({
    agreements: rows.map((r) => ({
      kind: r.kind,
      at: r.at,
      order: r.ref,
      texts: r.text_version.split(" ").map((t) => { const [page, lang, date] = t.split("/"); return { page, lang, date }; }),
    })),
  });
});

export const acceptTerms = signedIn(async (c, u, b) => {
  const version = versionsOf(b.version, ["terms", "privacy"]);
  if (!version) return fail("NO_TERMS", "Accept the terms of service and the privacy policy.", 400);
  const at = Math.floor(Date.now() / 1000);
  await c.env.DB.batch([
    await agreementRow(c, { userId: u.id, email: u.email, kind: "terms", version, lang: u.lang, at }),
    c.env.DB.prepare("UPDATE users SET terms_at = ? WHERE id = ?").bind(at, u.id),
  ]);
  return json({ ok: true });
});
