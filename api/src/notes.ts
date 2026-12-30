/**
 * A member's notifications in the site's header bell (src/scripts/site/notes.js), whether or not a device of theirs
 * shows them: what the panel sent to them (push_campaigns) and their own news (a reading ready, a refund answered, a
 * coupon given, a membership's reading waiting), of the last 30 days and since they joined. Nothing is copied: both are read from where they stand, with
 * the member's other things (store.ts), and an offer that is over is left out. A guest's list is what their own browser
 * was sent (public/sw.js).
 *
 *   POST /notes/seen                 the bell was opened: everything until now is read, but what was marked as unread
 *   POST /notes/mark { id, mark }    one of them: "hidden" (deleted), "unread", or "read" (opened, or the notification's own button). Answers with the list
 */
import { signedIn } from "./auth.ts";
import { fail, json, type Ctx } from "./http.ts";
import type { Lang } from "./mails.ts";
import { AUTO, type Texts } from "./push-words.ts";
import { offPicture } from "./push.ts";

const DAYS = 30 * 86400;
const MOST = 20;

/** `path` without the language; "coupons" instead of a path opens the member's coupons. */
export type Note = { id: string; unread?: true; read?: true; kind: string; at: number; title: string; body: string; path: string; icon?: string };
type Sent = { id: number; kind: string; texts: string; path: string; at: number; lang: Lang; type: string | null; amount: number | null };
type Own = { kind: "ready" | "refund" | "coupon" | "credit" | "skipped"; ref: string; at: number; lang: Lang; type: string | null; amount: number | null };

export const notesQueries = (db: D1Database, userId: string, now: number) => [
  // the audiences are those of push.ts; an offer must still be open
  db.prepare(`SELECT k.id, k.kind, k.texts, k.path, k.send_at AS at, COALESCE(u.contact_lang, u.lang) AS lang, COALESCE(s.type, g.type) AS type, COALESCE(s.amount, g.amount) AS amount
    FROM push_campaigns k JOIN users u ON u.id = ?1
    LEFT JOIN sales s ON k.kind = 'sale' AND s.starts_at <= k.send_at AND s.stopped_at IS NULL AND (s.ends_at IS NULL OR s.ends_at >= ?2)
    LEFT JOIN campaigns g ON k.kind = 'coupon' AND k.path = 'readings/?code=' || g.code AND g.audience = 'public' AND g.archived_at IS NULL AND (g.expires_at IS NULL OR g.expires_at >= ?2)
    WHERE (k.status = 'sent' OR (k.local = 1 AND k.status = 'scheduled' AND k.send_at <= ?2)) AND k.send_at > MAX(u.created_at, ?3) AND (k.lang IS NULL OR k.lang = COALESCE(u.contact_lang, u.lang))
      AND (k.audience IN ('all', 'members') OR (k.audience = 'buyers' AND EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id)))
      AND (k.kind <> 'sale' OR s.id IS NOT NULL) AND (k.kind <> 'coupon' OR g.id IS NOT NULL)
    ORDER BY k.send_at DESC LIMIT 60`).bind(userId, now, now - DAYS),
  db.prepare(`SELECT n.*, COALESCE(u.contact_lang, u.lang) AS lang FROM (
      SELECT 'ready' AS kind, id AS ref, delivered_at AS at, NULL AS type, NULL AS amount FROM orders WHERE user_id = ?1 AND delivered_at > ?3
      UNION ALL SELECT 'refund', order_id, closed_at, NULL, NULL FROM refund_requests WHERE user_id = ?1 AND status <> 'open' AND closed_at > ?3
      UNION ALL SELECT 'coupon', c.whop_id, m.given_at, c.type, c.amount FROM member_coupons m JOIN coupons c ON c.whop_id = m.whop_id
        WHERE m.user_id = ?1 AND m.used_at IS NULL AND m.given_at > ?3 AND (c.expires_at IS NULL OR c.expires_at > ?2)
      UNION ALL SELECT CASE status WHEN 'ready' THEN 'credit' ELSE 'skipped' END, id, given_at, NULL, NULL FROM credits WHERE user_id = ?1 AND given_at > ?3 AND status IN ('ready', 'skipped')
        AND EXISTS (SELECT 1 FROM credits r WHERE r.user_id = ?1 AND r.status = 'ready')
    ) n JOIN users u ON u.id = ?1 ORDER BY n.at DESC LIMIT ${MOST}`).bind(userId, now, now - DAYS),
  db.prepare("SELECT notes_seen_at AS seen FROM users WHERE id = ?").bind(userId),
  db.prepare("SELECT note, mark FROM note_marks WHERE user_id = ?").bind(userId),
  // the latest daily horoscope, for a day
  db.prepare("SELECT sign, title, body, at FROM daily_notes WHERE user_id = ? AND at > ?").bind(userId, now - 86400),
];

/** The answers of notesQueries as the page shows them, newest first; the same offer sent again stands once (and once
 * deleted, its older copies do not come forward). */
export function notesFrom([sent, own, seen, marks, daily]: D1Result[]): { notes: Note[]; seen: number } {
  const icon = (r: Sent | Own) => {
    const i = r.type && r.amount ? offPicture({ type: r.type, amount: r.amount }, r.lang).icon : undefined;
    return i ? { icon: i } : {};
  };
  const marked = new Map((marks.results as { note: string; mark: string }[]).map((m) => [m.note, m.mark]));
  const add = (n: Note) => { const m = marked.get(n.id); if (m !== "hidden") notes.push(m ? { ...n, [m]: true } : n); };
  const once = new Set<string>();
  const notes: Note[] = [];
  for (const r of sent.results as Sent[]) {
    let t: Texts;
    try { t = JSON.parse(r.texts) as Texts; } catch { continue; }
    const w = t[r.lang] ?? t.en;
    const key = `${r.kind} ${r.path}${r.kind === "news" ? ` ${w?.title}` : ""}`;
    if (!w || once.has(key)) continue;
    once.add(key);
    add({ id: `c${r.id}`, kind: r.kind, at: r.at, title: w.title, body: w.body, path: r.path, ...icon(r) });
  }
  for (const r of own.results as Own[]) {
    const w = AUTO[r.kind][r.lang] ?? AUTO[r.kind].en;
    add({ id: `${r.kind}:${r.ref}`, kind: r.kind === "coupon" ? "mine" : r.kind, at: r.at, ...w, path: r.kind === "coupon" ? "coupons" : r.kind === "credit" || r.kind === "skipped" ? "membership/" : `orders/?id=${encodeURIComponent(r.ref)}`, ...icon(r) });
  }
  for (const r of daily.results as { sign: string; title: string; body: string; at: number }[]) add({ id: `daily:${r.at}`, kind: "daily", at: r.at, title: r.title, body: r.body, path: `horoscope/${r.sign}/` });
  return { notes: notes.sort((a, b) => b.at - a.at).slice(0, MOST), seen: (seen.results as { seen: number | null }[])[0]?.seen ?? 0 };
}

export const seeNotes = signedIn(async (c, u) => {
  const at = Math.floor(Date.now() / 1000);
  await c.env.DB.prepare("UPDATE users SET notes_seen_at = ? WHERE id = ?").bind(at, u.id).run();
  return json({ seen: at });
});

const listOf = async (c: Ctx, userId: string) => notesFrom(await c.env.DB.batch(notesQueries(c.env.DB, userId, Math.floor(Date.now() / 1000)))).notes;

export const markNote = signedIn(async (c, u, b) => {
  const { id, mark } = b;
  // only what stands in the member's own list can be marked
  if (typeof mark !== "string" || !["hidden", "unread", "read"].includes(mark) || !(await listOf(c, u.id)).some((n) => n.id === id)) return fail("BAD_REQUEST", "Request refused.", 400);
  await c.env.DB.prepare("INSERT INTO note_marks (user_id, note, mark, at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (user_id, note) DO UPDATE SET mark = ?3, at = ?4").bind(u.id, id, mark, Math.floor(Date.now() / 1000)).run();
  return json({ notes: await listOf(c, u.id) });
});

/** Each night: marks on notifications the list no longer reaches. */
export const forgetMarks = (env: Env) => env.DB.prepare("DELETE FROM note_marks WHERE at < ?").bind(Math.floor(Date.now() / 1000) - DAYS - 86400).run();
