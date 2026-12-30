/**
 * The partner (affiliate) programme (#36, user's choices 2026-12-30): whoever brings a sale through a link of their own
 * (wizyclub.com/…?a=<Whop username>) gets PARTNER_PERCENT of what the buyer paid; of a membership, of its first payment only.
 * Whop keeps the count and pays. A reading's Whop product carries the rate itself (scripts/sync-whop.ts); a membership has
 * no general rate, as Whop would pay that on every renewal, so joining here writes a "first payment" rule for each plan.
 *
 * Whop credits nobody for a payment with several different readings (tried in its sandbox, 2026-12-30): the shop is told
 * by email and pays that share by hand. Which partner it was comes in the payment's `source`: "partner|<username>|…"
 * (src/scripts/site/source.js). A member who joins has their Whop username kept in the account (`users.partner`), so the share
 * button adds their link on every device; a guest's stays in their browser (src/scripts/site/own-partner.js).
 */
import { currentUser, publicUser, signedIn } from "./auth.ts";
import { body, fail, json, limited, RATE_LIMITED, type Ctx } from "./http.ts";
import { shopPartner } from "./mails.ts";
import { whop, WhopError } from "./whop.ts";

const ACCOUNT_ID = "biz_CPonu9YThst3zL"; // as in scripts/sync-whop.ts
/** The same as PARTNERS.percent in src/config/site.ts. */
export const PARTNER_PERCENT = 15;

/** A Whop username, as typed: "@Name" and capitals are taken. Emails, user ids and Discord ids, which Whop would also look
 * up, are not: the answer would tell a stranger whose they are. */
export const usernameIn = (v: unknown) => {
  const s = typeof v === "string" ? v.trim().replace(/^@/, "").toLowerCase() : "";
  return /^[a-z0-9][a-z0-9._-]{1,39}$/.test(s) && !/^\d+$/.test(s) && !s.startsWith("user_") && !s.startsWith("usr_") ? s : null;
};

type Affiliate = { id: string; user?: { username?: string | null } | null };

/** POST /partners/join { whop }: makes them a partner at Whop (again for one who is: the same answer), with the membership rules;
 * a signed-in member's name is kept in the account. */
export async function joinPartners(c: Ctx) {
  if (await limited(c, "partner", 5)) return RATE_LIMITED();
  const name = usernameIn((await body(c)).whop);
  if (!name) return fail("BAD_USERNAME", "Write your Whop username.", 400);
  let a: Affiliate | null;
  try {
    a = await whop<Affiliate>(c.env, "POST", "/affiliates", { account_id: ACCOUNT_ID, user_identifier: name });
  } catch (e) {
    if (e instanceof WhopError && e.status === 404) return fail("NO_SUCH_USER", "Whop does not know this username.", 404);
    throw e;
  }
  if (!a?.id) throw new Error("Whop gave no affiliate");
  const { results } = await c.env.DB.prepare("SELECT plan_id FROM tier_plans WHERE retired_at IS NULL").all<{ plan_id: string }>();
  // Whop answers with the same rule when there is one already
  await Promise.all(results.map((p) => whop(c.env, "POST", `/affiliates/${a.id}/overrides`, {
    id: a.id, override_type: "standard", plan_id: p.plan_id, commission_type: "percentage", commission_value: PARTNER_PERCENT, applies_to_payments: "first_payment",
  })));
  const partner = a.user?.username ?? name, u = await currentUser(c);
  if (!u) return json({ ok: true, name: partner });
  await c.env.DB.prepare("UPDATE users SET partner = ? WHERE id = ?").bind(partner, u.id).run();
  return json({ ok: true, name: partner, user: publicUser({ ...u, partner }) });
}

/** POST /partners/leave: the account's switch turned off. The name leaves the account; the links already shared go on earning at Whop. */
export const leavePartners = signedIn(async (c, u) => {
  await c.env.DB.prepare("UPDATE users SET partner = NULL WHERE id = ?").bind(u.id).run();
  return json({ user: publicUser({ ...u, partner: null }) });
});

/** The partner whose link brought a sale, when Whop pays them nothing for it: several different readings in one payment. */
export function unpaidPartner(source: string | null, lines: { id: number }[]) {
  const [kind, name] = (source ?? "").split("|");
  return kind === "partner" && new Set(lines.map((l) => l.id)).size > 1 ? usernameIn(name) : null;
}

/** Tells the shop to pay a share by hand. A name nobody joined with, or the buyer's own, gets nothing, as at Whop. When Whop cannot
 * be asked the email still goes, and says so. */
export async function tellPartnerShare(c: Ctx, o: { id: string; name: string; buyer: string | null; charged: number; currency: string; usd: number | null; paidAt: number }) {
  if (o.buyer?.toLowerCase() === o.name) return;
  let known: boolean | null = null;
  try {
    const r = await whop<{ data?: Affiliate[] }>(c.env, "GET", `/affiliates?account_id=${ACCOUNT_ID}&query=${encodeURIComponent(o.name)}`);
    known = (r?.data ?? []).some((a) => a.user?.username?.toLowerCase() === o.name);
  } catch (e) {
    console.error("tellPartnerShare", e instanceof Error ? e.message : String(e));
  }
  if (known === false) return;
  const part = (n: number) => Math.round(n * PARTNER_PERCENT) / 100;
  await shopPartner(c, { ...o, percent: PARTNER_PERCENT, share: part(o.charged), shareUsd: o.usd === null ? null : part(o.usd), sure: known === true });
}
