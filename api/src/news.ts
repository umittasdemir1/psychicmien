/**
 * The newsletter's one list (D1 subscribers, migration 0018): every address that gets it, members' too. A member's switch
 * (users.news, contact preferences) and the footer form are the same choice: whichever changes, setList and the
 * statements here keep both alike. The form is for people without an account (2026-12-22). Double opt-in: POST /news/subscribe sends a confirmation email; its link
 * (GET /news/confirm?t=…) puts the address on the list; every newsletter's link (GET or one-click POST
 * /news/leave?t=…) takes it off. Each yes and no is kept in consents (kind 'news', as members' choices).
 * Answers never say whether an address is already on the list. Leaving deletes the row; nightly, unconfirmed rows
 * older than 30 days go (privacy policy).
 */
import { cleanEmail, langIn } from "./auth.ts";
import { consentRow } from "./account.ts";
import { esc, frame, type Brand } from "./email.ts";
import { body, fail, json, limited, RATE_LIMITED, type Ctx } from "./http.ts";
import type { Lang } from "./mails.ts";

type Row = { email: string; lang: string; token: string; status: string; asked_at: number };

const W: Record<Lang, { subject: string; title: string; lead: string; button: string; ignore: string; why: string; privacy: string }> = {
  en: {
    subject: "Confirm your subscription to {brand}",
    title: "One tap to confirm",
    lead: "Tap the button to get {brand}'s emails now and then: new readings, offers and guides. You can unsubscribe at any time with the link in every email.",
    button: "Yes, subscribe me",
    ignore: "If you did not ask for this, ignore this email: you will not be added.",
    why: "You received this email because this address was entered in the newsletter form on {brand}.",
    privacy: "Privacy",
  },
  es: {
    subject: "Confirma tu suscripción a {brand}",
    title: "Un toque para confirmar",
    lead: "Toca el botón para recibir de vez en cuando los correos de {brand}: lecturas nuevas, ofertas y guías. Puedes darte de baja cuando quieras con el enlace de cada correo.",
    button: "Sí, suscribirme",
    ignore: "Si no lo pediste, ignora este correo: no te añadiremos.",
    why: "Recibiste este correo porque esta dirección se escribió en el formulario del boletín de {brand}.",
    privacy: "Privacidad",
  },
  tr: {
    subject: "{brand} aboneliğini onayla",
    title: "Onaylamak için tek dokunuş",
    lead: "Ara sıra {brand}'dan e-posta almak için düğmeye dokun: yeni okumalar, kampanyalar ve rehberler. Her e-postadaki bağlantıyla istediğin an abonelikten çıkabilirsin.",
    button: "Evet, abone ol",
    ignore: "Bunu sen istemediysen bu e-postayı görmezden gel: listeye eklenmezsin.",
    why: "Bu e-postayı, bu adres {brand}'daki bülten formuna yazıldığı için aldın.",
    privacy: "Gizlilik",
  },
  ar: {
    subject: "أكّد اشتراكك في {brand}",
    title: "نقرة واحدة للتأكيد",
    lead: "انقر على الزر لتصلك رسائل {brand} من حين لآخر: قراءات جديدة وعروض وأدلة. يمكنك إلغاء الاشتراك في أي وقت من الرابط الموجود في كل رسالة.",
    button: "نعم، اشترك",
    ignore: "إن لم تطلب ذلك، فتجاهل هذه الرسالة: لن تُضاف إلى القائمة.",
    why: "وصلتك هذه الرسالة لأن هذا العنوان كُتب في نموذج النشرة البريدية على {brand}.",
    privacy: "الخصوصية",
  },
  ru: {
    subject: "Подтвердите подписку на {brand}",
    title: "Одно нажатие для подтверждения",
    lead: "Нажмите кнопку, чтобы иногда получать письма {brand}: новые чтения, предложения и руководства. Отписаться можно в любой момент по ссылке в каждом письме.",
    button: "Да, подписаться",
    ignore: "Если вы этого не просили, просто проигнорируйте письмо: вас не добавят в список.",
    why: "Вы получили это письмо, потому что этот адрес указали в форме рассылки на {brand}.",
    privacy: "Конфиденциальность",
  },
};

const brandOf = (c: Ctx): Brand => ({ name: c.env.MAIL_NAME, site: c.env.SITE_ORIGIN, contact: "hello@wizyclub.com" });
const apiBase = (c: Ctx) => `${c.url.protocol}//${c.url.host}`;

/** The confirmation email. */
export function confirmEmail(lang: Lang, link: string, brand: Brand) {
  const w = W[lang];
  const b = (s: string) => s.replaceAll("{brand}", brand.name);
  const rows = `<tr><td style="padding-top:20px"><p class="ink" style="margin:0;font-size:16px;line-height:1.6;color:#101c2b">${esc(b(w.lead))}</p></td></tr>
<tr><td align="center" style="padding:32px 0"><a href="${esc(link)}" style="display:inline-block;padding:14px 28px;border-radius:999px;background:#c92519;color:#ffffff;font-size:16px;font-weight:700;text-decoration:none">${esc(w.button)}</a></td></tr>
<tr><td><p class="soft" style="margin:0;font-size:14px;line-height:1.6;color:#3d4852">${esc(w.ignore)}</p></td></tr>`;
  const subject = b(w.subject);
  const html = frame(lang, brand, { subject, preheader: b(w.lead), title: w.title, rows, why: b(w.why), privacy: w.privacy, width: 520 });
  const host = brand.site.replace(/^https?:\/\//, "");
  const text = `${w.title}\n\n${b(w.lead)}\n\n${w.button}: ${link}\n\n${w.ignore}\n\n—\n${b(w.why)}\n\n${brand.name} · ${host} · ${brand.contact}`;
  return { subject, html, text };
}

/** Puts an address on the list or takes it off, for the batch that changes a member's own switch (users.news). */
export const setList = (c: Ctx, email: string, on: boolean, lang: string, now: number) =>
  on
    ? c.env.DB.prepare(
        `INSERT INTO subscribers (email, lang, token, status, created_at, asked_at, confirmed_at) VALUES (?1, ?2, ?3, 'on', ?4, ?4, ?4)
         ON CONFLICT (email) DO UPDATE SET lang = ?2, status = 'on', confirmed_at = COALESCE(confirmed_at, ?4)`,
      ).bind(email.toLowerCase(), lang, token(), now)
    : c.env.DB.prepare("DELETE FROM subscribers WHERE email = ?").bind(email.toLowerCase());

/** Whether an address is on the list (an account being made with it starts with its switch on). */
export const onList = async (c: Ctx, email: string) =>
  !!(await c.env.DB.prepare("SELECT 1 FROM subscribers WHERE email = ? AND status = 'on'").bind(email.toLowerCase()).first());

const memberOf = async (c: Ctx, email: string) => (await c.env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first<{ id: string }>())?.id ?? null;

const token = () => [...crypto.getRandomValues(new Uint8Array(20))].map((x) => x.toString(16).padStart(2, "0")).join("");

/** POST /news/subscribe { email, lang, website }: a confirmation email, at most one per address in 10 minutes. */
export async function subscribe(c: Ctx) {
  if (await limited(c, "news", 3)) return RATE_LIMITED();
  const b = await body(c);
  // a field people never see: only robots fill it in; they are answered as if it worked
  if (typeof b.website === "string" && b.website) return json({ ok: true });
  const email = cleanEmail(b.email);
  if (!email) return fail("BAD_EMAIL", "Enter a valid email address.", 400);
  const lang = langIn(b.lang) as Lang;
  const now = Math.floor(Date.now() / 1000);
  const row = await c.env.DB.prepare("SELECT email, lang, token, status, asked_at FROM subscribers WHERE email = ?").bind(email).first<Row>();
  if (row?.status === "on" || (row && now - row.asked_at < 600)) return json({ ok: true });
  const t = row?.token ?? token();
  await c.env.DB.prepare(
    `INSERT INTO subscribers (email, lang, token, status, created_at, asked_at) VALUES (?1, ?2, ?3, 'pending', ?4, ?4)
     ON CONFLICT (email) DO UPDATE SET lang = ?2, status = 'pending', asked_at = ?4`,
  ).bind(email, lang, t, now).run();
  const m = confirmEmail(lang, `${apiBase(c)}/news/confirm?t=${t}`, brandOf(c));
  await c.env.EMAIL.send({ from: { email: c.env.MAIL_FROM, name: c.env.MAIL_NAME }, to: email, replyTo: "hello@wizyclub.com", subject: m.subject, html: m.html, text: m.text });
  return json({ ok: true });
}

const back = (c: Ctx, lang: string, state: "on" | "off" | "bad") =>
  new Response(null, { status: 303, headers: { location: `${c.env.SITE_ORIGIN}/${langIn(lang)}/newsletter/?s=${state}`, "cache-control": "no-store" } });

async function byToken(c: Ctx) {
  const t = c.url.searchParams.get("t") ?? "";
  if (!/^[0-9a-f]{40}$/.test(t)) return null;
  return c.env.DB.prepare("SELECT email, lang, token, status, asked_at FROM subscribers WHERE token = ?").bind(t).first<Row>();
}

/** GET /news/confirm?t=…: on the list (a second open changes nothing); a member's switch goes on with it. */
export async function confirm(c: Ctx) {
  const r = await byToken(c);
  if (!r) return back(c, "en", "bad");
  if (r.status !== "on") {
    const now = Math.floor(Date.now() / 1000);
    await c.env.DB.batch([
      c.env.DB.prepare("UPDATE subscribers SET status = 'on', confirmed_at = ? WHERE email = ?").bind(now, r.email),
      c.env.DB.prepare("UPDATE users SET news = 1 WHERE email = ?").bind(r.email),
      await consentRow(c, await memberOf(c, r.email), r.email, true, r.lang, now),
    ]);
  }
  return back(c, r.lang, "on");
}

/** GET (a person) or POST (a mail app's one-click unsubscribe) /news/leave?t=…: the address leaves the list for good
 *  (the privacy policy: only the record of the choice stays, in consents, with the address as a one-way code). A
 *  member's switch goes off with it. An unknown link answers "unsubscribed" too: a second tap finds nothing left. */
export async function leave(c: Ctx) {
  const r = await byToken(c);
  if (r) {
    const now = Math.floor(Date.now() / 1000);
    await c.env.DB.batch([
      c.env.DB.prepare("DELETE FROM subscribers WHERE email = ?").bind(r.email),
      c.env.DB.prepare("UPDATE users SET news = 0 WHERE email = ?").bind(r.email),
      ...(r.status === "on" ? [await consentRow(c, await memberOf(c, r.email), r.email, false, r.lang, now)] : []),
    ]);
  }
  return c.req.method === "POST" ? json({ ok: true }) : back(c, r?.lang ?? (c.url.searchParams.get("lang") ?? "en"), "off");
}

/** Each night: an address never confirmed is deleted 30 days after it was entered (the privacy policy says so). */
export const forgetUnconfirmed = (env: Env) =>
  env.DB.prepare("DELETE FROM subscribers WHERE status = 'pending' AND created_at < ?").bind(Math.floor(Date.now() / 1000) - 30 * 86400).run();
