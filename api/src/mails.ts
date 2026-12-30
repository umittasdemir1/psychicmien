/**
 * The emails about an order (2026-12-22, owner: "everything that should come by email"). Each one is sent once
 * (table sent_mails, migration 0016) and never stops what caused it: a failure is logged and the order stays written.
 *
 * To the buyer, in the language of the site they ordered on (en, es, tr, ar, ru), from noreply@, replies to hello@:
 *   order      the order is received: what was bought and when it arrives (the delivery policy's promise)
 *   asked      a member's refund request is received
 *   refunded   money went back (in full or in part)
 *   (the reading itself and a turned-down refund request are sent by the panel, which has the same look)
 * To the shop, orders@wizyclub.com, in Turkish, replies to the buyer:
 *   new order, refund made, dispute opened or changed (the refund request has its own, orders.ts)
 */
import { receiptOf, type PaidPayment, type Receipt } from "./receipt.ts";
import { esc, frame, type Brand } from "./email.ts";
import type { Ctx } from "./http.ts";

export type Lang = "en" | "es" | "tr" | "ar" | "ru";
export const langOf = (v: unknown): Lang => (["en", "es", "tr", "ar", "ru"].includes(String(v)) ? (v as Lang) : "en");
const TAG: Record<Lang, string> = { en: "en-US", es: "es-ES", tr: "tr-TR", ar: "ar", ru: "ru-RU" };

export const shortNo = (id: string) => id.replace(/^(pay|cr)_/, "").slice(0, 8).toUpperCase();
export const money = (amount: number, currency: string, lang: Lang = "en") => {
  try {
    // in Arabic the sign of "US$" would jump to its other side: an invisible mark holds it
    return new Intl.NumberFormat(TAG[lang], { style: "currency", currency: currency.toUpperCase() }).format(amount).replace(/[A-Z]\$/g, "$&\u200e");
  } catch {
    return `${amount.toFixed(2)} ${currency.toUpperCase()}`;
  }
};

/** The delivery policy's promise: an order paid 12:00–22:00 Türkiye time (UTC+3) within 1 hour, else at the start of
 *  the next working day (12:00 Türkiye time). Answers the kind and the latest moment, in Unix seconds. */
export function promiseOf(paidAt: number): { soon: boolean; by: number } {
  const local = paidAt + 3 * 3600;
  const hour = Math.floor((local % 86400) / 3600);
  if (hour >= 12 && hour < 22) return { soon: true, by: paidAt + 3600 };
  const dayStart = local - (local % 86400); // 00:00 local, as local seconds
  const noon = dayStart + 12 * 3600 + (hour >= 22 ? 86400 : 0);
  return { soon: false, by: noon - 3 * 3600 + 3600 };
}

type Words = {
  privacy: string;
  why: string;
  reply: string;
  order: { subject: string; title: string; lead: string; soon: string; later: string; spam: string; account: string; qty: string };
  asked: { subject: string; title: string; lead: string; why: string };
  refunded: { subject: string; title: string; full: string; part: string; bank: string };
};

const W: Record<Lang, Words> = {
  en: {
    privacy: "Privacy",
    why: "You received this email because you ordered on {brand}.",
    reply: "Questions? Just reply to this email.",
    order: {
      subject: "Thank you for your order #{no}",
      title: "Thank you for your order",
      lead: "We received your order #{no}. Mien will write your reading for you personally.",
      soon: "Your reading will be sent to this email address within 1 hour.",
      later: "Your order came in outside our working hours (12:00–22:00 Türkiye time), so your reading will be sent to this email address at the start of the next working day.",
      spam: "If you cannot find it, please check your spam or junk folder.",
      account: "You can follow your order under Orders on {host}.",
      qty: "× {n}",
    },
    asked: {
      subject: "We received your refund request · order #{no}",
      title: "We received your refund request",
      lead: "We received your refund request for order #{no}. We will reply by email as soon as we can.",
      why: "You received this email because you asked for a refund on {brand}.",
    },
    refunded: {
      subject: "Your refund for order #{no}",
      title: "Your refund is on its way",
      full: "We refunded {amount} for order #{no} to your payment method.",
      part: "We refunded {amount} of order #{no} to your payment method.",
      bank: "Depending on your bank, it shows within 5–10 business days.",
    },
  },
  es: {
    privacy: "Privacidad",
    why: "Recibiste este correo porque hiciste un pedido en {brand}.",
    reply: "¿Tienes alguna pregunta? Responde a este correo.",
    order: {
      subject: "Gracias por tu pedido #{no}",
      title: "Gracias por tu pedido",
      lead: "Recibimos tu pedido #{no}. Mien escribirá tu lectura personalmente para ti.",
      soon: "Tu lectura se enviará a esta dirección de correo en menos de 1 hora.",
      later: "Tu pedido llegó fuera de nuestro horario (12:00–22:00, hora de Turquía), así que tu lectura se enviará a esta dirección de correo al comienzo del siguiente día laborable.",
      spam: "Si no la encuentras, revisa la carpeta de spam o correo no deseado.",
      account: "Puedes seguir tu pedido en Pedidos, en {host}.",
      qty: "× {n}",
    },
    asked: {
      subject: "Recibimos tu solicitud de reembolso · pedido #{no}",
      title: "Recibimos tu solicitud de reembolso",
      lead: "Recibimos tu solicitud de reembolso del pedido #{no}. Te responderemos por correo lo antes posible.",
      why: "Recibiste este correo porque pediste un reembolso en {brand}.",
    },
    refunded: {
      subject: "Tu reembolso del pedido #{no}",
      title: "Tu reembolso está en camino",
      full: "Te reembolsamos {amount} del pedido #{no} en tu método de pago.",
      part: "Te reembolsamos {amount} del pedido #{no} en tu método de pago.",
      bank: "Según tu banco, aparecerá en un plazo de 5 a 10 días hábiles.",
    },
  },
  tr: {
    privacy: "Gizlilik",
    why: "Bu e-postayı {brand}’da sipariş verdiğin için aldın.",
    reply: "Bir sorun mu var? Bu e-postayı yanıtlaman yeterli.",
    order: {
      subject: "Siparişin için teşekkürler #{no}",
      title: "Siparişin için teşekkürler",
      lead: "#{no} numaralı siparişini aldık. Okumanı Mien sana özel yazacak.",
      soon: "Okuman 1 saat içinde bu e-posta adresine gönderilecek.",
      later: "Siparişin çalışma saatlerimizin (Türkiye saatiyle 12:00–22:00) dışında geldi; okuman bir sonraki iş gününün başında bu e-posta adresine gönderilecek.",
      spam: "Bulamazsan spam ya da gereksiz klasörüne bak.",
      account: "Siparişini {host} üzerinde Siparişler bölümünden takip edebilirsin.",
      qty: "× {n}",
    },
    asked: {
      subject: "İade talebini aldık · sipariş #{no}",
      title: "İade talebini aldık",
      lead: "#{no} numaralı sipariş için iade talebini aldık. En kısa sürede e-postayla yanıt vereceğiz.",
      why: "Bu e-postayı {brand}’da iade talebinde bulunduğun için aldın.",
    },
    refunded: {
      subject: "#{no} numaralı siparişinin iadesi",
      title: "İaden yolda",
      full: "#{no} numaralı sipariş için {amount} ödeme yöntemine iade edildi.",
      part: "#{no} numaralı siparişin {amount} tutarındaki kısmı ödeme yöntemine iade edildi.",
      bank: "Bankana göre 5–10 iş günü içinde görünür.",
    },
  },
  ar: {
    privacy: "الخصوصية",
    why: "وصلتك هذه الرسالة لأنك قدّمت طلبًا على {brand}.",
    reply: "لديك سؤال؟ فقط ردّ على هذه الرسالة.",
    order: {
      subject: "شكرًا لطلبك رقم {no}",
      title: "شكرًا لطلبك",
      lead: "استلمنا طلبك رقم {no}. ستُكتب قراءتك لك شخصيًا بقلم Mien.",
      soon: "ستُرسل قراءتك إلى هذا البريد الإلكتروني خلال ساعة واحدة.",
      later: "وصل طلبك خارج ساعات عملنا (12:00–22:00 بتوقيت تركيا)، لذلك ستُرسل قراءتك إلى هذا البريد الإلكتروني في بداية يوم العمل التالي.",
      spam: "إن لم تجدها، تحقّق من مجلد الرسائل غير المرغوب فيها.",
      account: "يمكنك متابعة طلبك من قسم الطلبات على {host}.",
      qty: "× {n}",
    },
    asked: {
      subject: "استلمنا طلب الاسترداد · الطلب رقم {no}",
      title: "استلمنا طلب الاسترداد",
      lead: "استلمنا طلب استرداد المبلغ للطلب رقم {no}. سنردّ عليك بالبريد الإلكتروني في أقرب وقت ممكن.",
      why: "وصلتك هذه الرسالة لأنك طلبت استرداد مبلغ على {brand}.",
    },
    refunded: {
      subject: "استرداد مبلغ الطلب رقم {no}",
      title: "المبلغ المسترد في طريقه إليك",
      full: "أعدنا {amount} عن الطلب رقم {no} إلى وسيلة الدفع الخاصة بك.",
      part: "أعدنا {amount} من الطلب رقم {no} إلى وسيلة الدفع الخاصة بك.",
      bank: "بحسب مصرفك، يظهر المبلغ خلال 5 إلى 10 أيام عمل.",
    },
  },
  ru: {
    privacy: "Конфиденциальность",
    why: "Вы получили это письмо, потому что сделали заказ на {brand}.",
    reply: "Есть вопрос? Просто ответьте на это письмо.",
    order: {
      subject: "Спасибо за заказ №{no}",
      title: "Спасибо за заказ",
      lead: "Мы получили ваш заказ №{no}. Mien напишет ваше чтение лично для вас.",
      soon: "Ваше чтение будет отправлено на этот адрес в течение 1 часа.",
      later: "Ваш заказ пришёл вне нашего рабочего времени (12:00–22:00 по времени Турции), поэтому ваше чтение будет отправлено на этот адрес в начале следующего рабочего дня.",
      spam: "Если не можете его найти, проверьте папку «Спам».",
      account: "Следить за заказом можно в разделе «Заказы» на {host}.",
      qty: "× {n}",
    },
    asked: {
      subject: "Мы получили ваш запрос на возврат · заказ №{no}",
      title: "Мы получили ваш запрос на возврат",
      lead: "Мы получили ваш запрос на возврат по заказу №{no}. Мы ответим по почте как можно скорее.",
      why: "Вы получили это письмо, потому что запросили возврат на {brand}.",
    },
    refunded: {
      subject: "Возврат по заказу №{no}",
      title: "Возврат уже в пути",
      full: "Мы вернули {amount} по заказу №{no} на ваш способ оплаты.",
      part: "Мы вернули {amount} из заказа №{no} на ваш способ оплаты.",
      bank: "В зависимости от банка деньги появятся в течение 5–10 рабочих дней.",
    },
  },
};

/** The receipt of a payment, in the buyer's language. */
export const receiptFor = (c: Mailer, payment: PaidPayment, lang: Lang) => receiptOf(payment, lang, c.env.MAIL_NAME, money, TAG[lang]);

/** What an email needs of a request: also given by the cron, which has no request. */
type Mailer = Pick<Ctx, "env">;
const brandOf = (c: Mailer): Brand => ({ name: c.env.MAIL_NAME, site: c.env.SITE_ORIGIN, contact: "hello@wizyclub.com" });
const p = (s: string, cls = "ink", color = "#101c2b", size = 16) =>
  `<tr><td style="padding-top:20px"><p class="${cls}" style="margin:0;font-size:${size}px;line-height:1.6;color:${color}">${s}</p></td></tr>`;

/** Sends once per key: the key is written first and only its writer sends; a failed send lets the key go again. */
export async function once(c: Mailer, key: string, send: () => Promise<unknown>) {
  const now = Math.floor(Date.now() / 1000);
  const r = await c.env.DB.prepare("INSERT OR IGNORE INTO sent_mails (key, sent_at) VALUES (?, ?)").bind(key, now).run();
  if (!r.meta.changes) return false;
  try {
    await send();
    return true;
  } catch (e) {
    await c.env.DB.prepare("DELETE FROM sent_mails WHERE key = ?").bind(key).run().catch(() => undefined);
    console.error("mail", key.split(":")[0], e instanceof Error ? e.message : String(e));
    return false;
  }
}

export async function toBuyer(c: Mailer, to: string, m: { subject: string; html: string; text: string }) {
  await c.env.EMAIL.send({ from: { email: c.env.MAIL_FROM, name: c.env.MAIL_NAME }, to, replyTo: "hello@wizyclub.com", subject: m.subject, html: m.html, text: m.text });
}

/** The receipt under the email's words: a line, its title, a row for each fact. */
function receiptRows(r: Receipt, lang: Lang) {
  const end = lang === "ar" ? "left" : "right";
  const row = (x: Receipt["rows"][number], i: number) => {
    const size = i ? 15 : 18, weight = i ? 400 : 700;
    return `<tr><td class="soft" style="padding:6px 0;font-size:15px;line-height:1.5;color:#3d4852;vertical-align:top">${esc(x.label)}</td><td class="ink" align="${end}" style="padding:6px 0;padding-${end === "right" ? "left" : "right"}:16px;font-size:${size}px;line-height:1.5;font-weight:${weight};color:#101c2b;text-align:${end};vertical-align:top">${x.code ? `<span dir="ltr">${esc(x.value)}</span>` : esc(x.value)}</td></tr>`;
  };
  return `<tr><td style="padding-top:32px"><div class="rule" style="height:1px;line-height:1px;font-size:1px;background:#d3dbe1">&nbsp;</div></td></tr>
<tr><td style="padding-top:24px"><h2 class="ink" style="margin:0 0 8px;font-size:20px;line-height:1.3;font-weight:700;color:#101c2b">${esc(r.title)}</h2><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${r.rows.map(row).join("")}</table></td></tr>${r.notes.map((n) => p(esc(n), "faint", "#66717a", 14)).join("")}`;
}

export function buyerMail(c: Mailer, lang: Lang, o: { subject: string; title: string; lines: string[]; list?: string[]; why: string; link?: { url: string; text: string }; receipt?: Receipt | null }) {
  const brand = brandOf(c);
  const host = brand.site.replace(/^https?:\/\//, "");
  const list = o.list?.length
    ? `<tr><td style="padding-top:20px"><table role="presentation" cellpadding="0" cellspacing="0">${o.list.map((x) => `<tr><td class="ink" style="padding:4px 0;font-size:16px;line-height:1.5;color:#101c2b;font-weight:600">${esc(x)}</td></tr>`).join("")}</table></td></tr>`
    : "";
  const [lead, ...rest] = o.lines;
  const link = o.link
    ? `<tr><td style="padding-top:24px"><a class="ink" href="${esc(o.link.url)}" style="font-size:16px;font-weight:600;color:#101c2b;text-decoration:underline">${esc(o.link.text)}</a></td></tr>`
    : "";
  const rows = p(esc(lead!)) + list + link + rest.map((l) => p(esc(l), "soft", "#3d4852", 15)).join("") + (o.receipt ? receiptRows(o.receipt, lang) : "");
  const html = frame(lang, brand, { subject: o.subject, preheader: lead!, title: o.title, rows, why: o.why, privacy: W[lang].privacy });
  const text = [o.title, "", lead!, ...(o.list?.length ? ["", ...o.list.map((x) => `- ${x}`)] : []), ...(o.link ? ["", `${o.link.text}: ${o.link.url}`] : []), "", ...rest, ...(o.receipt ? ["", o.receipt.title, ...o.receipt.rows.map((r) => `${r.label}: ${r.value}`), ...o.receipt.notes] : []), "", "—", o.why, "", `${brand.name} · ${host} · ${brand.contact}`].join("\n");
  return { subject: o.subject, html, text };
}

export const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? "");

/** Reading names in a language (English when it has none). */
export async function names(c: Mailer, ids: number[], lang: Lang) {
  if (!ids.length) return new Map<number, string>();
  const rows = (await c.env.DB.prepare(`SELECT product_id, lang, name FROM product_texts WHERE product_id IN (${ids.map(() => "?").join(",")}) AND lang IN (?, 'en')`)
    .bind(...ids, lang).all<{ product_id: number; lang: string; name: string }>()).results;
  return new Map(ids.map((id) => [id, rows.find((r) => r.product_id === id && r.lang === lang)?.name ?? rows.find((r) => r.product_id === id)?.name ?? `WZ${id}`]));
}

export interface OrderFacts {
  id: string;
  email: string | null;
  lang: Lang;
  member: boolean;
  lines: { id: number; qty: number }[];
  paidAt: number;
  /** The payment as Whop has it, for the receipt; none for a member's own reading, which costs nothing. */
  payment?: PaidPayment;
}

/** To the buyer: the order is received. */
export async function orderReceived(c: Ctx, o: OrderFacts) {
  if (!o.email) return;
  const w = W[o.lang];
  const brand = brandOf(c);
  const host = brand.site.replace(/^https?:\/\//, "");
  const v = { no: shortNo(o.id), brand: brand.name, host };
  const n = await names(c, o.lines.map((l) => l.id), o.lang);
  const when = promiseOf(o.paidAt).soon ? w.order.soon : w.order.later;
  const m = buyerMail(c, o.lang, {
    subject: fill(w.order.subject, v),
    title: w.order.title,
    lines: [fill(w.order.lead, v), when, w.order.spam, ...(o.member ? [fill(w.order.account, v)] : []), w.reply],
    list: o.lines.map((l) => `${n.get(l.id)}${l.qty > 1 ? ` ${fill(w.order.qty, { n: String(l.qty) })}` : ""}`),
    why: fill(w.why, v),
    receipt: o.payment ? receiptFor(c, o.payment, o.lang) : null,
  });
  await once(c, `order:${o.id}`, () => toBuyer(c, o.email!, m));
}

/** To the buyer: their refund request is received. */
export async function refundAsked(c: Ctx, o: { id: string; email: string; lang: Lang; at: number }) {
  const w = W[o.lang];
  const v = { no: shortNo(o.id), brand: c.env.MAIL_NAME };
  const m = buyerMail(c, o.lang, { subject: fill(w.asked.subject, v), title: w.asked.title, lines: [fill(w.asked.lead, v), w.reply], why: fill(w.asked.why, v) });
  await once(c, `asked:${o.id}:${o.at}`, () => toBuyer(c, o.email, m));
}

/** To the buyer: money went back. `refunded` (in the paid currency) keys it, so a second refund mails again. */
export async function refundMade(c: Ctx, o: { id: string; email: string | null; lang: Lang; refunded: number; currency: string; full: boolean }) {
  if (!o.email || o.refunded <= 0) return;
  const w = W[o.lang];
  const v = { no: shortNo(o.id), brand: c.env.MAIL_NAME, amount: money(o.refunded, o.currency, o.lang) };
  const m = buyerMail(c, o.lang, { subject: fill(w.refunded.subject, v), title: w.refunded.title, lines: [fill(o.full ? w.refunded.full : w.refunded.part, v), w.refunded.bank, w.reply], why: fill(w.why, v) });
  await once(c, `refunded:${o.id}:${o.refunded.toFixed(2)}`, () => toBuyer(c, o.email!, m));
}

// ---------- to the shop (orders@wizyclub.com), in Turkish ----------

const panelLink = (c: Ctx, path: string) => (c.env.PANEL_ORIGIN ? `${c.env.PANEL_ORIGIN}${path}` : null);

async function toShop(c: Ctx, key: string, o: { subject: string; title: string; rows: [string, string][]; extra?: string; extraText?: string; link?: string | null; replyTo?: string | null }) {
  const table = `<table cellpadding="4">${o.rows.map(([k, v]) => `<tr><td style="color:#6b6566;vertical-align:top">${esc(k)}</td><td>${esc(v).replace(/\n/g, "<br>")}</td></tr>`).join("")}</table>`;
  const html = `<p><b>${esc(o.title)}</b></p>${table}${o.extra ?? ""}${o.link ? `<p><a href="${o.link}">Panelde aç</a></p>` : ""}`;
  const text = `${o.title}\n\n${o.rows.map(([k, v]) => `${k}: ${v}`).join("\n")}${o.extraText ? `\n\n${o.extraText}` : ""}${o.link ? `\n\nPanelde aç: ${o.link}` : ""}`;
  return once(c, key, () =>
    c.env.EMAIL.send({ from: { email: c.env.MAIL_FROM, name: c.env.MAIL_NAME }, to: c.env.ORDERS_EMAIL, replyTo: o.replyTo ?? "hello@wizyclub.com", subject: o.subject, html, text }),
  );
}

const LABEL: Record<string, string> = { name: "Ad", birth: "Doğum tarihi ve cinsiyet", country: "Ülke", questions: "Sorular", second: "İkinci kişi", love: "İlişki durumu" };
const LOVE_TR: Record<string, string> = { single: "Bekâr", together: "İlişkisi var", married: "Evli", complicated: "Karışık", apart: "Yeni ayrılmış" };
const METHOD: Record<string, string> = { card: "Kart", apple_pay: "Apple Pay", google_pay: "Google Pay", paypal: "PayPal", link: "Link", klarna: "Klarna", cashapp: "Cash App", credit: "Üyelik okuması" };

/** To the shop: a new order, every reading with what was sent with it. Replies go to the buyer. */
export async function shopNewOrder(c: Ctx, o: OrderFacts & { name: string | null; charged: number; currency: string; usd: number | null; method: string | null; promo: string | null; source?: string | null; details: Record<string, string>[]; tier?: string | null }) {
  const n = await names(c, o.lines.map((l) => l.id), "en");
  const coupon = o.promo ? (await c.env.DB.prepare("SELECT code FROM coupons WHERE whop_id = ?1 OR whop_id = (SELECT coupon_id FROM coupon_amounts WHERE whop_id = ?1)").bind(o.promo).first<{ code: string }>())?.code ?? o.promo : null;
  const own = o.promo ? await c.env.DB.prepare("SELECT percent FROM member_codes WHERE whop_id = ?").bind(o.promo).first<{ percent: number }>() : null;
  const tier = o.tier ?? (await c.env.DB.prepare("SELECT tier FROM orders WHERE id = ?").bind(o.id).first<{ tier: string | null }>())?.tier;
  const pr = promiseOf(o.paidAt);
  const at = (s: number) => new Date((s + 3 * 3600) * 1000).toISOString().slice(0, 16).replace("T", " ");
  const parts = o.lines.map((l, i) => {
    const d = o.details[i] ?? {};
    const answers = Object.entries(d).filter(([, v]) => String(v).trim()).map(([k, v]) => `${LABEL[k] ?? k}: ${k === "love" ? (LOVE_TR[v] ?? v) : v}`).join("\n") || "Bilgi gönderilmemiş.";
    return { head: `WZ${l.id} · ${n.get(l.id) ?? ""}${l.qty > 1 ? ` × ${l.qty}` : ""}`, answers };
  });
  const lines = parts.map((x) => `<p style="margin:16px 0 4px"><b>${esc(x.head)}</b></p><p style="margin:0;white-space:pre-wrap">${esc(x.answers)}</p>`);
  const total = `${money(o.charged, o.currency, "tr")}${o.usd !== null && o.currency !== "usd" ? ` (${money(o.usd, "usd", "tr")})` : ""}`;
  await toShop(c, `shop-order:${o.id}`, {
    subject: `Yeni sipariş #${shortNo(o.id)} · ${total} · ${o.lines.map((l) => n.get(l.id)).join(", ")}`.slice(0, 180),
    title: "Yeni sipariş",
    rows: [
      ["Sipariş", `#${shortNo(o.id)} (${o.id})`],
      ["Müşteri", `${o.name || "-"} <${o.email ?? "-"}>${o.member ? " · üye" : " · misafir"}`],
      ["Tutar", total],
      ["Ödeme", o.method ? (METHOD[o.method] ?? o.method) : "-"],
      ["Kupon", own ? `Üye indirimi %${own.percent}` : (coupon ?? "-")],
      ...(tier ? [["Üyelik", tier === "premium" ? "Premium · öncelikli" : "Plus"] as [string, string]] : []),
      ...(o.source ? [["Kaynak", o.source === "direct" ? "Doğrudan" : o.source.split("|").filter(Boolean).map((s, i) => (s === "partner" && !i ? "Ortak" : s === "share" && i !== 1 ? "Paylaş düğmesi" : s)).join(" · ")] as [string, string]] : []),
      ["Site dili", o.lang.toUpperCase()],
      ["Ödeme zamanı", `${at(o.paidAt)} (Türkiye)`],
      ["Teslim sözü", `${pr.soon ? "1 saat içinde" : "sonraki iş gününün başında"}, en geç ${at(pr.by)}`],
    ],
    extra: lines.join(""),
    extraText: parts.map((x) => `${x.head}\n${x.answers}`).join("\n\n"),
    link: panelLink(c, `/wizyclub/orders/${o.id}`),
    replyTo: o.email,
  });
}

/** To the shop: money went back (from the panel or from Whop). */
export async function shopRefund(c: Ctx, o: { id: string; email: string | null; refunded: number; currency: string; full: boolean; membership?: string; partner?: string | null }) {
  await toShop(c, `shop-refund:${o.id}:${o.refunded.toFixed(2)}`, {
    subject: `İade yapıldı #${shortNo(o.id)} · ${money(o.refunded, o.currency, "tr")}${o.full ? "" : " (kısmi)"}`,
    title: o.full ? "İade yapıldı" : "Kısmi iade yapıldı",
    rows: [
      [o.membership ? "Üyelik ödemesi" : "Sipariş", `#${shortNo(o.id)} (${o.id})`],
      ["Müşteri", o.email ?? "-"],
      ["İade edilen", money(o.refunded, o.currency, "tr")],
      ...(o.partner ? [["Ortaklık payı", `@${o.partner} için elle ödenecek pay vardı: ${o.full ? "gönderme" : "kalan tutara göre gönder"}.`] as [string, string]] : []),
    ],
    link: panelLink(c, o.membership ? `/wizyclub/memberships/${o.membership}` : `/wizyclub/orders/${o.id}`),
    replyTo: o.email,
  });
}

/** To the shop: a partner's share that Whop does not pay (several readings in one payment; partners.ts), to send by hand. It
 * waits 30 days, as Whop's own shares do, so a refund comes before it. */
export async function shopPartner(c: Ctx, o: { id: string; name: string; percent: number; share: number; shareUsd: number | null; charged: number; currency: string; paidAt: number; sure: boolean }) {
  const share = `${money(o.share, o.currency, "tr")}${o.shareUsd !== null && o.currency !== "usd" ? ` (${money(o.shareUsd, "usd", "tr")})` : ""}`;
  const day = new Date((o.paidAt + 30 * 86400 + 3 * 3600) * 1000).toISOString().slice(0, 10).split("-").reverse().join(".");
  await toShop(c, `partner:${o.id}`, {
    subject: `Ortaklık payı: @${o.name} · ${share} · #${shortNo(o.id)}`,
    title: "Elle gönderilecek ortaklık payı",
    rows: [
      ["Ortak (Whop adı)", `@${o.name}${o.sure ? "" : " (ortak olduğu doğrulanamadı, göndermeden önce Whop'ta bak)"}`],
      ["Gönderilecek", share],
      ["Ne zaman", `${day} tarihinden sonra, sipariş iade edilmediyse`],
      ["Sipariş", `#${shortNo(o.id)}, ${money(o.charged, o.currency, "tr")}, payı %${o.percent}`],
      ["Neden elle", "Aynı ödemede farklı okumalar var; Whop böyle siparişte ortağa pay yazmıyor."],
    ],
    link: panelLink(c, `/wizyclub/orders/${o.id}`),
  });
}

/** To the shop: a dispute (chargeback) was opened or changed. Disputes have a deadline: answer them in Whop. */
export async function shopDispute(c: Ctx, o: { payment: string; type: string; dispute: Record<string, unknown> }) {
  const d = o.dispute;
  const str = (v: unknown) => (v === null || v === undefined || v === "" ? "-" : typeof v === "object" ? JSON.stringify(v) : String(v));
  const id = typeof d.id === "string" ? d.id : o.payment;
  await toShop(c, `dispute:${id}:${o.type}:${str(d.status)}`, {
    subject: `⚠️ İtiraz (chargeback) #${shortNo(o.payment)} · ${str(d.status)}`,
    title: "Ödemeye itiraz",
    rows: [
      ["Olay", o.type],
      ["Sipariş", `#${shortNo(o.payment)} (${o.payment})`],
      ["Durum", str(d.status)],
      ["Neden", str(d.reason)],
      ["Tutar", str(d.amount)],
      ["Yanıt için son gün", str(d.needs_response_by ?? d.due_by ?? d.evidence_due_by)],
    ],
    extra: "<p>İtirazlar Whop panelinden, son günden önce yanıtlanır (kanıt: siparişin, teslimin ve kabul edilen koşulların kaydı).</p>",
    link: panelLink(c, `/wizyclub/orders/${o.payment}`),
  });
}
