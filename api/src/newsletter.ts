/**
 * Newsletters (table newsletters, migration 0032): written in the panel (WizyClub mode → Bülten), sent here by the minute cron
 * to the one list (subscribers, status 'on'), each in their own language, every one with its unsubscribe link and the mail
 * app's own one-click button. A batch is claimed before it is sent, so nobody gets one twice; when the sending limit is
 * reached the rest waits for the next minute. The links say where a sale came from: "newsletter||n12" (site/source.js).
 */
import { esc, frame, type Brand } from "./email.ts";
import type { Lang } from "./mails.ts";

/** Emails in one run of the cron (a minute). */
const BATCH = 40;

export type NewsWords = { subject: string; title: string; body: string; button: string };
type Row = { id: number; texts: string; path: string; audience: string; lang: string | null; test_email: string | null; cursor: string };
type Reader = { email: string; lang: string; token: string };

/** Whom an audience means, on subscribers s: the same words as in the panel's src/lib/wizy/newsletter.ts. */
const AUDIENCE: Record<string, string> = {
  all: "1",
  members: "EXISTS (SELECT 1 FROM users u WHERE u.email = s.email)",
  guests: "NOT EXISTS (SELECT 1 FROM users u WHERE u.email = s.email)",
  buyers: "EXISTS (SELECT 1 FROM orders o LEFT JOIN users u ON u.id = o.user_id WHERE lower(COALESCE(u.email, o.email)) = s.email)",
};

const W: Record<Lang, { why: string; leave: string; privacy: string }> = {
  en: { why: "You received this email because you asked for news and offers from {brand}.", leave: "Unsubscribe", privacy: "Privacy" },
  es: { why: "Recibiste este correo porque pediste novedades y ofertas de {brand}.", leave: "Cancelar suscripción", privacy: "Privacidad" },
  tr: { why: "Bu e-postayı {brand}’dan haber ve fırsat almak istediğin için aldın.", leave: "Abonelikten çık", privacy: "Gizlilik" },
  ar: { why: "وصلتك هذه الرسالة لأنك طلبت أخبار {brand} وعروضه.", leave: "إلغاء الاشتراك", privacy: "الخصوصية" },
  ru: { why: "Вы получили это письмо, потому что подписались на новости и предложения {brand}.", leave: "Отписаться", privacy: "Конфиденциальность" },
};

/** Subject, HTML and plain text of one newsletter for one reader. */
export function newsletterEmail(lang: Lang, w: NewsWords, o: { id: number; path: string; leave: string }, brand: Brand) {
  const l = W[lang];
  const go = new URL(`${brand.site}/${lang}/${o.path}`);
  go.searchParams.set("utm_source", "newsletter");
  if (o.id) go.searchParams.set("utm_campaign", `n${o.id}`);
  const why = l.why.replace("{brand}", brand.name);
  const paras = w.body.trim().split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const rows = `<tr><td style="padding-top:20px">${paras.map((p) => `<p class="ink" style="margin:0 0 16px;font-size:16px;line-height:1.65;color:#101c2b">${esc(p).replace(/\n/g, "<br>")}</p>`).join("")}</td></tr>
<tr><td align="center" style="padding:16px 0 28px"><a href="${esc(go.href)}" style="display:inline-block;padding:14px 28px;border-radius:999px;background:#c92519;color:#ffffff;font-size:16px;font-weight:700;text-decoration:none">${esc(w.button)}</a></td></tr>
<tr><td align="center"><p class="soft" style="margin:0;font-size:14px;line-height:1.6;color:#3d4852;text-align:center"><a class="soft" href="${esc(o.leave)}" style="color:#3d4852">${esc(l.leave)}</a></p></td></tr>`;
  const html = frame(lang, brand, { subject: w.subject, preheader: paras[0] ?? "", title: w.title, rows, why, privacy: l.privacy });
  const text = `${w.title}\n\n${paras.join("\n\n")}\n\n${w.button}: ${go.href}\n\n—\n${why}\n${l.leave}: ${o.leave}\n\n${brand.name} · ${brand.site.replace(/^https?:\/\//, "")} · ${brand.contact}`;
  return { subject: w.subject, html, text };
}

async function sendOne(env: Env, n: Row, texts: Partial<Record<string, NewsWords>>, to: Reader) {
  const lang = (to.lang in W ? to.lang : "en") as Lang;
  const w = texts[lang];
  if (!w) throw new Error(`no words in ${lang}`);
  const leave = `https://api.wizyclub.com/news/leave?t=${to.token}`;
  const test = n.audience === "test";
  const m = newsletterEmail(lang, w, { id: test ? 0 : n.id, path: n.path, leave }, { name: env.MAIL_NAME, site: env.SITE_ORIGIN, contact: "hello@wizyclub.com" });
  await env.EMAIL.send({
    from: { email: env.MAIL_FROM, name: env.MAIL_NAME }, to: to.email, replyTo: "hello@wizyclub.com", subject: m.subject, html: m.html, text: m.text,
    headers: { "List-Unsubscribe": `<${leave}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  });
}

/** Cloudflare's own sending limits (E_RATE_LIMIT_EXCEEDED, E_DAILY_LIMIT_EXCEEDED): the rest waits, nobody is skipped. */
export const limitReached = (e: unknown) => /limit/i.test(`${(e as { code?: string })?.code ?? ""} ${e instanceof Error ? e.message : ""}`);

/** The tries the owner sends to themselves: one address, in the language chosen, then the row is gone. */
async function sendTests(env: Env, now: number) {
  const { results } = await env.DB.prepare("SELECT id, texts, path, audience, lang, test_email, cursor FROM newsletters WHERE audience = 'test' AND status = 'scheduled' AND send_at <= ? LIMIT 5").bind(now).all<Row>();
  for (const n of results) {
    if (!(await env.DB.prepare("DELETE FROM newsletters WHERE id = ?").bind(n.id).run()).meta.changes || !n.test_email) continue;
    const s = await env.DB.prepare("SELECT token FROM subscribers WHERE email = ?").bind(n.test_email).first<{ token: string }>();
    await sendOne(env, n, JSON.parse(n.texts), { email: n.test_email, lang: n.lang ?? "tr", token: s?.token ?? "" })
      .catch((e) => console.error("newsletter test", e instanceof Error ? e.message : String(e)));
  }
}

/** A member reads in their own language (their profile's, else the site's), whatever the list was joined in. */
const LANG = "COALESCE((SELECT COALESCE(m.contact_lang, m.lang) FROM users m WHERE m.email = s.email), s.lang)";

/** Each minute: the next batch of the oldest newsletter whose time has come. Answers how many went out. */
export async function sendNewsletters(env: Env, now = Math.floor(Date.now() / 1000), batch = BATCH): Promise<number> {
  await sendTests(env, now);
  const n = await env.DB.prepare("SELECT id, texts, path, audience, lang, test_email, cursor FROM newsletters WHERE audience <> 'test' AND status = 'scheduled' AND send_at <= ? ORDER BY send_at, id LIMIT 1").bind(now).first<Row>();
  if (!n) return 0;
  const end = (status: string) => env.DB.prepare("UPDATE newsletters SET status = ? WHERE id = ? AND status = 'scheduled'").bind(status, n.id).run();
  // a coupon that is over by now is not offered to anybody (any more)
  const code = n.path.split("?code=")[1];
  if (code && !(await env.DB.prepare("SELECT 1 FROM campaigns WHERE code = ?1 AND audience = 'public' AND archived_at IS NULL AND (expires_at IS NULL OR expires_at >= ?2)").bind(code, now).first())) {
    await end("expired");
    return 0;
  }
  const { results: readers } = await env.DB.prepare(`SELECT s.email, ${LANG} AS lang, s.token FROM subscribers s WHERE s.status = 'on' AND s.token > ?1 AND (?2 IS NULL OR ${LANG} = ?2) AND ${AUDIENCE[n.audience] ?? "0"}
    ORDER BY s.token LIMIT ?3`).bind(n.cursor, n.lang, batch).all<Reader>();
  if (!readers.length) { await end("sent"); return 0; }
  const last = readers[readers.length - 1].token;
  // claimed first: a run that overlaps this one finds the cursor moved and stops
  if (!(await env.DB.prepare("UPDATE newsletters SET cursor = ?1 WHERE id = ?2 AND cursor = ?3 AND status = 'scheduled'").bind(last, n.id, n.cursor).run()).meta.changes) return 0;
  const texts = JSON.parse(n.texts);
  let sent = 0, failed = 0, before = n.cursor, waits = false;
  for (const r of readers) {
    try { await sendOne(env, n, texts, r); sent++; }
    catch (e) {
      console.error("newsletter", n.id, e instanceof Error ? e.message.slice(0, 160) : "error"); // never the address
      if (limitReached(e)) {
        await env.DB.prepare("UPDATE newsletters SET cursor = ?1 WHERE id = ?2 AND cursor = ?3").bind(before, n.id, last).run();
        waits = true;
        break;
      }
      failed++;
    }
    before = r.token;
  }
  await env.DB.prepare("UPDATE newsletters SET sent = sent + ?, failed = failed + ? WHERE id = ?").bind(sent, failed, n.id).run();
  if (!waits && readers.length < batch) await end("sent");
  return sent;
}
