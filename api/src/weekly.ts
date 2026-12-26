/**
 * The weekly horoscope by email (#43), a choice of its own in the account (contact preferences), apart from the newsletter.
 *
 *   POST /account/weekly { on }       the member's switch
 *   GET|POST /weekly/leave?u=&s=      the link in every email, and the mail app's one-click button; signed, no sign-in
 *
 * The texts are the site's (/push/weekly-{lang}.json, written days ahead by scripts/generate-weekly.ts). The minute cron sends them
 * on Mondays from 08:00 Türkiye time, for a day: a batch a minute, each member in the language of our emails.
 */
import { publicUser, signedIn, zodiacOf } from "./auth.ts";
import { esc, frame } from "./email.ts";
import { json, sha256, type Ctx } from "./http.ts";
import { langOf, type Lang } from "./mails.ts";
import { limitReached } from "./newsletter.ts";

const VERSION = "2026-12-26", DAY = 86400, FROM = 5 * 3600, BATCH = 20;
const nowS = () => Math.floor(Date.now() / 1000);

type Week = { title: string; general: string; love: string; work: string };
const W: Record<Lang, { love: string; work: string; button: string; why: string; leave: string; privacy: string }> = {
  en: { love: "Love", work: "Work and money", button: "Today's horoscope", why: "You received this email because you turned on the weekly horoscope in your {brand} account.", leave: "Stop the weekly horoscope", privacy: "Privacy" },
  es: { love: "Amor", work: "Trabajo y dinero", button: "Horóscopo de hoy", why: "Recibiste este correo porque activaste el horóscopo semanal en tu cuenta de {brand}.", leave: "Dejar de recibir el horóscopo semanal", privacy: "Privacidad" },
  tr: { love: "Aşk", work: "İş ve para", button: "Bugünkü yorumun", why: "Bu e-postayı, {brand} hesabında haftalık burç yorumunu açtığın için aldın.", leave: "Haftalık burcu durdur", privacy: "Gizlilik" },
  ar: { love: "الحب", work: "العمل والمال", button: "برجك اليوم", why: "وصلتك هذه الرسالة لأنك فعّلت البرج الأسبوعي في حسابك على {brand}.", leave: "إيقاف البرج الأسبوعي", privacy: "الخصوصية" },
  ru: { love: "Любовь", work: "Работа и деньги", button: "Гороскоп на сегодня", why: "Вы получили это письмо, потому что включили еженедельный гороскоп в аккаунте {brand}.", leave: "Отключить еженедельный гороскоп", privacy: "Конфиденциальность" },
};

export function weeklyEmail(lang: Lang, sign: string, t: Week, leave: string, brand: { name: string; site: string; contact: string }) {
  const w = W[lang], go = `${brand.site}/${lang}/horoscope/${sign}/?utm_source=weekly`, why = w.why.replace("{brand}", brand.name);
  const para = (s: string) => `<p class="ink" style="margin:0;font-size:16px;line-height:1.65;color:#101c2b">${esc(s)}</p>`;
  const part = (h: string, s: string) => `<tr><td style="padding-top:24px"><h2 class="ink" style="margin:0 0 8px;font-size:18px;line-height:1.35;font-weight:700;color:#101c2b">${esc(h)}</h2>${para(s)}</td></tr>`;
  const rows = `<tr><td style="padding-top:20px">${para(t.general)}</td></tr>${part(w.love, t.love)}${part(w.work, t.work)}
<tr><td align="center" style="padding:32px 0 28px"><a href="${esc(go)}" style="display:inline-block;padding:14px 28px;border-radius:999px;background:#c92519;color:#ffffff;font-size:16px;font-weight:700;text-decoration:none">${esc(w.button)}</a></td></tr>
<tr><td align="center"><p class="soft" style="margin:0;font-size:14px;line-height:1.6;color:#3d4852;text-align:center"><a class="soft" href="${esc(leave)}" style="color:#3d4852">${esc(w.leave)}</a></p></td></tr>`;
  const html = frame(lang, brand, { subject: t.title, preheader: t.general, title: t.title, rows, why, privacy: w.privacy });
  const text = `${t.title}\n\n${t.general}\n\n${w.love}\n${t.love}\n\n${w.work}\n${t.work}\n\n${w.button}: ${go}\n\n—\n${why}\n${w.leave}: ${leave}\n\n${brand.name} · ${brand.site.replace(/^https?:\/\//, "")} · ${brand.contact}`;
  return { subject: t.title, html, text };
}

const macOf = (env: Env, id: string) => sha256(`${env.SESSION_SECRET}|weekly|${id}`);
const choice = async (env: Env, id: string, email: string, lang: string, on: boolean) => env.DB.batch([
  env.DB.prepare("UPDATE users SET weekly = ? WHERE id = ?").bind(on ? 1 : 0, id),
  env.DB.prepare("INSERT INTO consents (user_id, email_hash, kind, granted, lang, text_version, at) VALUES (?, ?, 'weekly', ?, ?, ?, ?)")
    .bind(id, await sha256(email.toLowerCase()), on ? 1 : 0, lang, VERSION, nowS()),
]);

export const setWeekly = signedIn(async (c, u, b) => {
  const on = b.on === true;
  if (on !== !!u.weekly) await choice(c.env, u.id, u.email, u.contact_lang ?? u.lang, on);
  return json({ user: publicUser({ ...u, weekly: on ? 1 : 0 }) });
});

export async function leaveWeekly(c: Ctx) {
  const id = c.url.searchParams.get("u") ?? "", mac = c.url.searchParams.get("s") ?? "";
  const good = /^[0-9a-f-]{36}$/.test(id) && mac === (await macOf(c.env, id));
  const u = good ? await c.env.DB.prepare("SELECT email, lang, contact_lang, weekly FROM users WHERE id = ?").bind(id).first<{ email: string; lang: string; contact_lang: string | null; weekly: number }>() : null;
  if (u?.weekly) await choice(c.env, id, u.email, u.contact_lang ?? u.lang, false);
  if (c.req.method === "POST") return json({ ok: true });
  return new Response(null, { status: 303, headers: { location: `${c.env.SITE_ORIGIN}/${langOf(u?.contact_lang ?? u?.lang)}/newsletter/?s=${good ? "weekly" : "bad"}`, "cache-control": "no-store" } });
}

/** The Monday whose email goes out now, or null outside its day. */
export function weekNow(now: number) {
  const at = now - FROM, monday = at - (at % DAY) - ((Math.floor(at / DAY) + 3) % 7) * DAY; // 1 January 1970 was a Thursday
  return at - monday < DAY ? new Date(monday * 1000).toISOString().slice(0, 10) : null;
}

export async function sendWeekly(env: Env, now = nowS(), batch = BATCH): Promise<number> {
  const week = weekNow(now);
  if (!week) return 0;
  const { results } = await env.DB.prepare("SELECT id, email, lang, contact_lang, birth_date, weekly_sent FROM users WHERE weekly = 1 AND weekly_sent IS NOT ? LIMIT ?").bind(week, batch)
    .all<{ id: string; email: string; lang: string; contact_lang: string | null; birth_date: string; weekly_sent: string | null }>();
  const texts = new Map<Lang, Record<string, Week>>();
  let sent = 0;
  for (const u of results) {
    const lang = langOf(u.contact_lang ?? u.lang), sign = zodiacOf(u.birth_date);
    if (!texts.has(lang)) {
      const r = await fetch(`${env.SITE_ORIGIN}/push/weekly-${lang}.json`, { signal: AbortSignal.timeout(10_000) }).catch(() => null);
      texts.set(lang, r?.ok ? ((await r.json()) as Record<string, Record<string, Week>>)[week] ?? {} : {});
    }
    const t = sign ? texts.get(lang)![sign] : undefined;
    if (!t) continue; // not written (yet): looked at again the next minute, until the day is over
    // claimed first: a run that overlaps this one sends nothing twice
    if (!(await env.DB.prepare("UPDATE users SET weekly_sent = ?1 WHERE id = ?2 AND weekly = 1 AND weekly_sent IS NOT ?1").bind(week, u.id).run()).meta.changes) continue;
    const leave = `https://api.wizyclub.com/weekly/leave?u=${u.id}&s=${await macOf(env, u.id)}`;
    const m = weeklyEmail(lang, sign!, t, leave, { name: env.MAIL_NAME, site: env.SITE_ORIGIN, contact: "hello@wizyclub.com" });
    try {
      await env.EMAIL.send({
        from: { email: env.MAIL_FROM, name: env.MAIL_NAME }, to: u.email, replyTo: "hello@wizyclub.com", subject: m.subject, html: m.html, text: m.text,
        headers: { "List-Unsubscribe": `<${leave}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
      });
      sent++;
    } catch (e) {
      console.error("weekly", e instanceof Error ? e.message.slice(0, 160) : "error"); // never the address
      if (limitReached(e)) { await env.DB.prepare("UPDATE users SET weekly_sent = ? WHERE id = ?").bind(u.weekly_sent, u.id).run(); break; }
    }
  }
  return sent;
}
