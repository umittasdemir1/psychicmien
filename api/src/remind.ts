/**
 * "Remind me" on the checkout page (#73), for a visitor without an account: they type their address and ask for it, so it is no
 * advertising list and no other page collects it.
 *
 *   POST /cart/remind        { email, lang, lines: [{ id, qty }], website }: one email WAIT later, unless they have paid
 *   POST /cart/remind/done   { token }: paid (the thank-you page), whatever address they paid with
 *
 * At most one email a day to an address; the row goes after a week.
 */
import { cleanEmail } from "./auth.ts";
import { body, fail, json, limited, RATE_LIMITED, type Ctx } from "./http.ts";
import { buyerMail, fill, langOf, names, toBuyer, type Lang } from "./mails.ts";

const DAY = 86400, WAIT = 3 * 3600;
const nowS = () => Math.floor(Date.now() / 1000);

const W: Record<Lang, { subject: string; title: string; lead: string; button: string; place: string; reply: string; why: string }> = {
  en: {
    subject: "Your cart on {brand}", title: "Your cart is waiting",
    lead: "You asked us to remind you. This is what you left in your cart:", button: "Back to checkout",
    place: "Your cart is kept in the browser you filled it in. Open this link there.", reply: "Questions? Just reply to this email.",
    why: "You received this email because a reminder was asked for with this address on {brand}'s checkout page. We send it once.",
  },
  es: {
    subject: "Tu carrito en {brand}", title: "Tu carrito te espera",
    lead: "Nos pediste que te lo recordáramos. Esto es lo que dejaste en tu carrito:", button: "Volver al pago",
    place: "Tu carrito se guarda en el navegador en el que lo llenaste. Abre este enlace allí.", reply: "¿Tienes preguntas? Responde a este correo.",
    why: "Recibiste este correo porque se pidió un recordatorio con esta dirección en la página de pago de {brand}. Lo enviamos una sola vez.",
  },
  tr: {
    subject: "{brand} sepetin", title: "Sepetin seni bekliyor",
    lead: "Hatırlatmamızı istemiştin. Sepetinde bunlar kaldı:", button: "Ödemeye dön",
    place: "Sepetin, onu doldurduğun tarayıcıda duruyor. Bağlantıyı orada aç.", reply: "Sorun mu var? Bu e-postayı yanıtlaman yeterli.",
    why: "Bu e-postayı, {brand} ödeme sayfasında bu adresle hatırlatma istendiği için aldın. Bir kez göndeririz.",
  },
  ar: {
    subject: "سلتك في {brand}", title: "سلتك في انتظارك",
    lead: "طلبت منا أن نذكّرك. هذا ما تركته في سلتك:", button: "العودة إلى الدفع",
    place: "سلتك محفوظة في المتصفح الذي ملأتها فيه. افتح الرابط هناك.", reply: "لديك سؤال؟ فقط ردّ على هذه الرسالة.",
    why: "وصلتك هذه الرسالة لأن تذكيرًا طُلب بهذا العنوان في صفحة الدفع على {brand}. نرسلها مرة واحدة.",
  },
  ru: {
    subject: "Ваша корзина на {brand}", title: "Ваша корзина ждёт",
    lead: "Вы просили напомнить. Вот что осталось в вашей корзине:", button: "Вернуться к оплате",
    place: "Корзина хранится в том браузере, где вы её собрали. Откройте ссылку там.", reply: "Есть вопросы? Просто ответьте на это письмо.",
    why: "Вы получили это письмо, потому что на странице оплаты {brand} попросили напоминание на этот адрес. Мы отправляем его один раз.",
  },
};

export async function askReminder(c: Ctx) {
  if (await limited(c, "remind", 3)) return RATE_LIMITED();
  const b = await body(c);
  if (typeof b.website === "string" && b.website) return json({ ok: true }); // only robots fill it in
  const email = cleanEmail(b.email);
  if (!email) return fail("BAD_EMAIL", "Enter a valid email address.", 400);
  const lines = (Array.isArray(b.lines) ? b.lines.slice(0, 4) : [])
    .map((l: { id?: unknown; qty?: unknown }) => ({ id: Number(l?.id), qty: Math.min(9, Math.max(1, Math.floor(Number(l?.qty)) || 1)) }))
    .filter((l) => Number.isInteger(l.id) && l.id > 0);
  const known = lines.length
    ? (await c.env.DB.prepare(`SELECT id FROM products WHERE status = 'active' AND id IN (${lines.map(() => "?").join(",")})`).bind(...lines.map((l) => l.id)).all<{ id: number }>()).results.map((r) => r.id)
    : [];
  const cart = lines.filter((l) => known.includes(l.id));
  if (!cart.length) return fail("BAD_REQUEST", "The cart is empty.", 400);
  const now = nowS(), token = crypto.randomUUID();
  const r = await c.env.DB.prepare(`INSERT INTO cart_reminders (email, lang, lines, token, asked_at) VALUES (?1, ?2, ?3, ?4, ?5)
    ON CONFLICT (email) DO UPDATE SET lang = ?2, lines = ?3, token = ?4, asked_at = ?5, sent_at = NULL WHERE cart_reminders.sent_at IS NULL OR cart_reminders.sent_at < ?5 - ${DAY}`)
    .bind(email, langOf(b.lang), JSON.stringify(cart), token, now).run();
  return r.meta.changes ? json({ ok: true, token }) : fail("ALREADY_SENT", "This address got its reminder today.", 409);
}

export async function reminderDone(c: Ctx) {
  const b = await body(c);
  if (typeof b.token === "string") await c.env.DB.prepare("DELETE FROM cart_reminders WHERE token = ? AND sent_at IS NULL").bind(b.token).run();
  return json({ ok: true });
}

/** The minute cron: the reminders whose time has come; one who has paid meanwhile gets none. */
export async function sendReminders(env: Env, now = nowS()) {
  const { results } = await env.DB.prepare("SELECT email, lang, lines, asked_at FROM cart_reminders WHERE sent_at IS NULL AND asked_at <= ? ORDER BY asked_at LIMIT 20").bind(now - WAIT)
    .all<{ email: string; lang: string; lines: string; asked_at: number }>();
  for (const r of results) {
    const paid = await env.DB.prepare("SELECT 1 FROM orders WHERE lower(email) = ? AND paid_at > ?").bind(r.email, r.asked_at - 600).first();
    if (paid) { await env.DB.prepare("DELETE FROM cart_reminders WHERE email = ?").bind(r.email).run(); continue; }
    if (!(await env.DB.prepare("UPDATE cart_reminders SET sent_at = ? WHERE email = ? AND sent_at IS NULL").bind(now, r.email).run()).meta.changes) continue;
    const lang = langOf(r.lang), w = W[lang], c = { env }, v = { brand: env.MAIL_NAME };
    const lines = JSON.parse(r.lines) as { id: number; qty: number }[], n = await names(c, lines.map((l) => l.id), lang);
    await toBuyer(c, r.email, buyerMail(c, lang, {
      subject: fill(w.subject, v), title: w.title, lines: [w.lead, w.place, w.reply], why: fill(w.why, v),
      list: lines.map((l) => `${n.get(l.id)}${l.qty > 1 ? ` × ${l.qty}` : ""}`),
      link: { url: `${env.SITE_ORIGIN}/${lang}/checkout/?utm_source=reminder`, text: w.button },
    })).catch(async (e) => {
      console.error("reminder", e instanceof Error ? e.message.slice(0, 160) : "error");
      // tried again for a day, then let go
      if (r.asked_at > now - DAY) await env.DB.prepare("UPDATE cart_reminders SET sent_at = NULL WHERE email = ?").bind(r.email).run();
    });
  }
}

/** Each night: a week is enough. */
export const forgetReminders = (env: Env) => env.DB.prepare("DELETE FROM cart_reminders WHERE asked_at < ?").bind(nowS() - 7 * DAY).run();
