/**
 * The emails about a membership, to the member in their contact language: started, renewed, payment failed or waiting for
 * the bank's approval, another plan chosen, cancelled, ended, a new reading open in the middle of the month, and the day before it renews (Whop's own
 * reminder is off with its other customer emails, 2026-12-25). They are worked out from how the
 * membership stands now, not from who changed it (the site, the panel or Whop), and each goes out once (sent_mails).
 * Amounts are in the membership's own currency, the one it began in.
 */
import { buyerMail, fill, langOf, money, once, receiptFor, toBuyer, type Lang } from "./mails.ts";
import type { PaidPayment } from "./receipt.ts";
import { whop } from "./whop.ts";

type Tier = "plus" | "premium";
type Mail = { subject: string; title: string; lines: string[]; button: string };
type Words = { why: string; started: Mail; renewed: Mail; late: Mail; verify: Mail; change: Mail; cancelled: Mail; ended: Mail; ready: Mail; soon: Mail; reply: string };
const TAG: Record<Lang, string> = { en: "en-US", es: "es-ES", tr: "tr-TR", ar: "ar", ru: "ru-RU" };
export const NAME: Record<Tier, string> = { plus: "Plus", premium: "Premium" };

const W: Record<Lang, Words> = {
  en: {
    why: "You received this email because you have a membership on {brand}.",
    reply: "Questions? Just reply to this email.",
    started: { subject: "Your {tier} membership has started", title: "Your {tier} membership has started", button: "My membership", lines: [
      "Your first Compass Reading is waiting. Ask for it on your membership page and it comes by email.",
      "Charged today: {paid}. Next payment: {price} on {date}, then every 30 days. Your membership stays in this currency.",
      "If you change your plan, the new one starts on your next payment day. You can cancel anytime on the same page and keep everything until {date}."] },
    renewed: { subject: "Your {tier} membership was renewed", title: "Your {tier} membership was renewed", button: "My membership", lines: [
      "Your Compass Reading is waiting. Ask for it on your membership page and it comes by email.",
      "Charged: {paid}. Next payment: {price} on {date}.",
      "You can change your plan or cancel on the same page."] },
    late: { subject: "Your membership payment did not go through", title: "Your payment did not go through", button: "Update my card", lines: [
      "We could not charge your card for your {tier} membership.",
      "Readings and the discount wait until the payment goes through. If your card has changed or expired, update it."] },
    verify: { subject: "Your bank wants you to approve the membership payment", title: "Your bank wants your approval", button: "Approve the payment", lines: [
      "Your bank stopped the payment for your {tier} membership until you approve it.",
      "The link opens the page of Whop, our payment provider. Sign in there with this email address and approve the payment.",
      "Until the payment goes through, new readings and the discount wait."] },
    change: { subject: "Your plan changes to {next} on {date}", title: "{next} starts on {date}", button: "My membership", lines: [
      "Until {date} you keep {tier} and nothing changes.",
      "On {date} {price} is charged, then every 30 days.",
      "Changed your mind? You can take it back on your membership page until then."] },
    cancelled: { subject: "Your membership is cancelled", title: "Your membership is cancelled", button: "My membership", lines: [
      "You will not be charged again. Everything stays open until {date}.",
      "If a Compass Reading is waiting, ask for it before that day. It ends with your membership.",
      "If you want to stay, you can take the cancellation back on your membership page until {date}."] },
    ended: { subject: "Your membership has ended", title: "Your membership has ended", button: "See the plans", lines: [
      "Your {tier} membership is over and you will not be charged again.",
      "Your account, your orders and everything free on the site stay as they are."] },
    ready: { subject: "Your new Compass Reading is open", title: "Your new Compass Reading is open", button: "Ask for my reading", lines: [
      "Ask for it on your membership page and it comes by email.",
      "One reading waits at most. If you have not asked for it when the next is due, the next one is not added."] },
    soon: { subject: "Your membership renews on {date}", title: "Your membership renews on {date}", button: "My membership", lines: [
      "On {date} {price} is charged for your {plan} membership, for the next 30 days.",
      "If you want to stay, there is nothing to do. You can change your plan or cancel on your membership page before then."] },
  },
  es: {
    why: "Recibiste este correo porque tienes una membresía en {brand}.",
    reply: "¿Tienes alguna pregunta? Responde a este correo.",
    started: { subject: "Tu membresía {tier} ha empezado", title: "Tu membresía {tier} ha empezado", button: "Mi membresía", lines: [
      "Tu primera Lectura Brújula te espera. Pídela en la página de tu membresía y llegará a tu correo.",
      "Cobrado hoy: {paid}. Próximo pago: {price} el {date}, y luego cada 30 días. Tu membresía sigue siempre en esta moneda.",
      "Si cambias de plan, el nuevo empieza en tu próximo día de pago. Puedes cancelar cuando quieras en la misma página y lo conservas todo hasta el {date}."] },
    renewed: { subject: "Tu membresía {tier} se ha renovado", title: "Tu membresía {tier} se ha renovado", button: "Mi membresía", lines: [
      "Tu Lectura Brújula te espera. Pídela en la página de tu membresía y llegará a tu correo.",
      "Cobrado: {paid}. Próximo pago: {price} el {date}.",
      "Puedes cambiar de plan o cancelar en la misma página."] },
    late: { subject: "El pago de tu membresía no se completó", title: "Tu pago no se completó", button: "Actualizar mi tarjeta", lines: [
      "No pudimos cobrar tu membresía {tier} en tu tarjeta.",
      "Las lecturas y el descuento quedan en espera hasta que se complete el pago. Si tu tarjeta cambió o caducó, actualízala."] },
    verify: { subject: "Tu banco pide que apruebes el pago de tu membresía", title: "Tu banco pide tu aprobación", button: "Aprobar el pago", lines: [
      "Tu banco ha detenido el pago de tu membresía {tier} hasta que lo apruebes.",
      "El enlace abre la página de Whop, nuestro proveedor de pagos. Entra allí con esta dirección de correo y aprueba el pago.",
      "Hasta que se complete el pago, las lecturas nuevas y el descuento quedan en espera."] },
    change: { subject: "Tu plan cambia a {next} el {date}", title: "{next} empieza el {date}", button: "Mi membresía", lines: [
      "Hasta el {date} conservas {tier} y no cambia nada.",
      "El {date} se cobran {price}, y luego cada 30 días.",
      "¿Cambiaste de idea? Hasta entonces puedes deshacerlo en la página de tu membresía."] },
    cancelled: { subject: "Tu membresía está cancelada", title: "Tu membresía está cancelada", button: "Mi membresía", lines: [
      "No se te volverá a cobrar. Todo sigue abierto hasta el {date}.",
      "Si te espera una Lectura Brújula, pídela antes de ese día. Termina junto con tu membresía.",
      "Si quieres quedarte, puedes deshacer la cancelación en la página de tu membresía hasta el {date}."] },
    ended: { subject: "Tu membresía ha terminado", title: "Tu membresía ha terminado", button: "Ver los planes", lines: [
      "Tu membresía {tier} ha terminado y no se te volverá a cobrar.",
      "Tu cuenta, tus pedidos y todo lo gratuito de la web siguen igual."] },
    ready: { subject: "Tu nueva Lectura Brújula está disponible", title: "Tu nueva Lectura Brújula está disponible", button: "Pedir mi lectura", lines: [
      "Pídela en la página de tu membresía y llegará a tu correo.",
      "Como máximo te espera una lectura. Si no la has pedido cuando toca la siguiente, esa no se añade."] },
    soon: { subject: "Tu membresía se renueva el {date}", title: "Tu membresía se renueva el {date}", button: "Mi membresía", lines: [
      "El {date} se cobrarán {price} por tu membresía {plan}, por los próximos 30 días.",
      "Si quieres seguir, no tienes que hacer nada. Antes de ese día puedes cambiar de plan o cancelar en la página de tu membresía."] },
  },
  tr: {
    why: "Bu e-postayı {brand}’da üyeliğin olduğu için aldın.",
    reply: "Bir sorun mu var? Bu e-postayı yanıtlaman yeterli.",
    started: { subject: "{tier} üyeliğin başladı", title: "{tier} üyeliğin başladı", button: "Üyeliğim", lines: [
      "İlk Pusula Okuman seni bekliyor. Üyelik sayfandan iste, e-postana gelsin.",
      "Bugün çekilen: {paid}. Sonraki ödeme: {date}, {price}; sonra 30 günde bir. Üyeliğin hep bu para biriminde devam eder.",
      "Paketini değiştirirsen yenisi sonraki ödeme gününde başlar. Aynı sayfadan istediğin an iptal edersin, {date} gününe kadar her şey açık kalır."] },
    renewed: { subject: "{tier} üyeliğin yenilendi", title: "{tier} üyeliğin yenilendi", button: "Üyeliğim", lines: [
      "Pusula Okuman seni bekliyor. Üyelik sayfandan iste, e-postana gelsin.",
      "Çekilen: {paid}. Sonraki ödeme: {date}, {price}.",
      "Paketini aynı sayfadan değiştirebilir ya da üyeliğini iptal edebilirsin."] },
    late: { subject: "Üyelik ödemen alınamadı", title: "Ödemen alınamadı", button: "Kartımı güncelle", lines: [
      "{tier} üyeliğinin ücretini kartından çekemedik.",
      "Ödeme geçene kadar yeni okuma ve indirim yok. Kartın değiştiyse ya da süresi dolduysa güncelle."] },
    verify: { subject: "Bankan üyelik ödemen için onayını istiyor", title: "Bankan onayını istiyor", button: "Ödemeyi onayla", lines: [
      "Bankan, {tier} üyeliğinin ödemesini sen onaylayana kadar durdurdu.",
      "Bağlantı, ödeme sağlayıcımız Whop'un sayfasını açar. Orada bu e-posta adresinle giriş yapıp ödemeyi onayla.",
      "Ödeme geçene kadar yeni okuma ve indirim yok."] },
    change: { subject: "Paketin {date} günü {next} oluyor", title: "{next} {date} günü başlıyor", button: "Üyeliğim", lines: [
      "{date} gününe kadar {tier} sürer, hiçbir şey değişmez.",
      "{date} günü {price} çekilir, sonra 30 günde bir yenilenir.",
      "Fikrin değişirse o güne kadar üyelik sayfandan vazgeçebilirsin."] },
    cancelled: { subject: "Üyeliğin iptal edildi", title: "Üyeliğin iptal edildi", button: "Üyeliğim", lines: [
      "Bir daha para çekilmeyecek. {date} gününe kadar her şey açık kalır.",
      "Bekleyen bir Pusula Okuman varsa o günden önce iste. Üyelikle birlikte o da biter.",
      "Kalmak istersen {date} gününe kadar üyelik sayfandan iptali geri alabilirsin."] },
    ended: { subject: "Üyeliğin sona erdi", title: "Üyeliğin sona erdi", button: "Paketlere bak", lines: [
      "{tier} üyeliğin bitti, bir daha para çekilmeyecek.",
      "Hesabın, siparişlerin ve sitedeki ücretsiz her şey olduğu gibi duruyor."] },
    ready: { subject: "Yeni Pusula Okuman açıldı", title: "Yeni Pusula Okuman açıldı", button: "Okumamı iste", lines: [
      "Üyelik sayfandan iste, e-postana gelsin.",
      "En fazla bir okuma seni bekler. Sıradakinin günü geldiğinde bunu istemediysen yenisi eklenmez."] },
    soon: { subject: "Üyeliğin {date} günü yenileniyor", title: "Üyeliğin {date} günü yenileniyor", button: "Üyeliğim", lines: [
      "{date} günü {plan} üyeliğinin sonraki 30 günü için {price} çekilecek.",
      "Devam etmek istiyorsan bir şey yapman gerekmez. O güne kadar üyelik sayfandan paketini değiştirebilir ya da iptal edebilirsin."] },
  },
  ar: {
    why: "وصلتك هذه الرسالة لأن لديك عضوية على {brand}.",
    reply: "لديك سؤال؟ فقط ردّ على هذه الرسالة.",
    started: { subject: "بدأت عضويتك {tier}", title: "بدأت عضويتك {tier}", button: "عضويتي", lines: [
      "قراءة البوصلة الأولى في انتظارك. اطلبها من صفحة عضويتك وستصلك عبر البريد الإلكتروني.",
      "المبلغ المخصوم اليوم: {paid}. الدفعة التالية: {price} في {date}، ثم كل 30 يومًا. تبقى عضويتك بهذه العملة.",
      "إذا غيّرت باقتك فستبدأ الجديدة في يوم الدفع التالي. يمكنك الإلغاء متى شئت من الصفحة نفسها، ويبقى كل شيء متاحًا حتى {date}."] },
    renewed: { subject: "تم تجديد عضويتك {tier}", title: "تم تجديد عضويتك {tier}", button: "عضويتي", lines: [
      "قراءة البوصلة في انتظارك. اطلبها من صفحة عضويتك وستصلك عبر البريد الإلكتروني.",
      "المبلغ المخصوم: {paid}. الدفعة التالية: {price} في {date}.",
      "يمكنك تغيير باقتك أو الإلغاء من الصفحة نفسها."] },
    late: { subject: "لم تكتمل دفعة عضويتك", title: "لم تكتمل دفعتك", button: "تحديث بطاقتي", lines: [
      "تعذّر خصم رسوم عضويتك {tier} من بطاقتك.",
      "تتوقف القراءات والخصم حتى تكتمل الدفعة. إذا تغيّرت بطاقتك أو انتهت صلاحيتها فحدّثها."] },
    verify: { subject: "يطلب مصرفك موافقتك على دفعة عضويتك", title: "يطلب مصرفك موافقتك", button: "الموافقة على الدفعة", lines: [
      "أوقف مصرفك دفعة عضويتك {tier} إلى أن توافق عليها.",
      "يفتح الرابط صفحة Whop، مزوّد الدفع لدينا. سجّل الدخول هناك بعنوان البريد الإلكتروني هذا ووافق على الدفعة.",
      "تتوقف القراءات الجديدة والخصم حتى تكتمل الدفعة."] },
    change: { subject: "تتغير باقتك إلى {next} في {date}", title: "تبدأ باقة {next} في {date}", button: "عضويتي", lines: [
      "تبقى باقة {tier} حتى {date} ولا يتغير شيء.",
      "في {date} يُخصم {price}، ثم كل 30 يومًا.",
      "إذا غيّرت رأيك يمكنك التراجع من صفحة عضويتك قبل ذلك اليوم."] },
    cancelled: { subject: "تم إلغاء عضويتك", title: "تم إلغاء عضويتك", button: "عضويتي", lines: [
      "لن يُخصم منك شيء بعد الآن. يبقى كل شيء متاحًا حتى {date}.",
      "إذا كانت لديك قراءة بوصلة في الانتظار فاطلبها قبل ذلك اليوم، لأنها تنتهي مع عضويتك.",
      "إذا أردت البقاء يمكنك التراجع عن الإلغاء من صفحة عضويتك حتى {date}."] },
    ended: { subject: "انتهت عضويتك", title: "انتهت عضويتك", button: "عرض الباقات", lines: [
      "انتهت عضويتك {tier} ولن يُخصم منك شيء بعد الآن.",
      "يبقى حسابك وطلباتك وكل ما هو مجاني على الموقع كما هو."] },
    ready: { subject: "قراءة البوصلة الجديدة متاحة", title: "قراءة البوصلة الجديدة متاحة", button: "اطلب قراءتي", lines: [
      "اطلبها من صفحة عضويتك وستصلك عبر البريد الإلكتروني.",
      "تنتظرك قراءة واحدة على الأكثر. إذا لم تطلبها قبل موعد التالية فلن تُضاف التالية."] },
    soon: { subject: "تتجدد عضويتك في {date}", title: "تتجدد عضويتك في {date}", button: "عضويتي", lines: [
      "في {date} سيُخصم {price} مقابل عضوية {plan} عن الثلاثين يومًا التالية.",
      "إذا أردت الاستمرار فلا حاجة إلى أي إجراء. يمكنك قبل ذلك اليوم تغيير باقتك أو إلغاء العضوية من صفحة عضويتك."] },
  },
  ru: {
    why: "Вы получили это письмо, потому что у вас есть подписка на {brand}.",
    reply: "Есть вопрос? Просто ответьте на это письмо.",
    started: { subject: "Ваша подписка {tier} началась", title: "Ваша подписка {tier} началась", button: "Моя подписка", lines: [
      "Первое чтение «Компас» ждёт вас. Запросите его на странице подписки, и оно придёт на почту.",
      "Списано сегодня: {paid}. Следующая оплата: {price}, {date}, затем каждые 30 дней. Подписка всегда остаётся в этой валюте.",
      "Если вы смените тариф, новый начнётся в день следующей оплаты. Отменить подписку можно в любой момент на той же странице, всё остаётся до {date}."] },
    renewed: { subject: "Ваша подписка {tier} продлена", title: "Ваша подписка {tier} продлена", button: "Моя подписка", lines: [
      "Чтение «Компас» ждёт вас. Запросите его на странице подписки, и оно придёт на почту.",
      "Списано: {paid}. Следующая оплата: {price}, {date}.",
      "Сменить тариф или отменить подписку можно на той же странице."] },
    late: { subject: "Оплата подписки не прошла", title: "Оплата не прошла", button: "Обновить карту", lines: [
      "Нам не удалось списать с карты оплату подписки {tier}.",
      "Чтения и скидка приостановлены, пока оплата не пройдёт. Если карта сменилась или истёк её срок, обновите её."] },
    verify: { subject: "Банк просит подтвердить оплату подписки", title: "Банк просит подтверждения", button: "Подтвердить оплату", lines: [
      "Банк приостановил оплату подписки {tier}, пока вы её не подтвердите.",
      "Ссылка открывает страницу Whop, нашего платёжного провайдера. Войдите там с этим адресом почты и подтвердите оплату.",
      "Пока оплата не пройдёт, новые чтения и скидка приостановлены."] },
    change: { subject: "{date} ваш тариф сменится на {next}", title: "{next} начнётся {date}", button: "Моя подписка", lines: [
      "До {date} остаётся {tier}, ничего не меняется.",
      "{date} спишется {price}, затем каждые 30 дней.",
      "Передумали? До этого дня смену можно отменить на странице подписки."] },
    cancelled: { subject: "Ваша подписка отменена", title: "Ваша подписка отменена", button: "Моя подписка", lines: [
      "Деньги больше не спишутся. Всё остаётся доступным до {date}.",
      "Если вас ждёт чтение «Компас», запросите его до этого дня. Оно закончится вместе с подпиской.",
      "Если хотите остаться, до {date} отмену можно отозвать на странице подписки."] },
    ended: { subject: "Ваша подписка закончилась", title: "Ваша подписка закончилась", button: "Посмотреть тарифы", lines: [
      "Подписка {tier} закончилась, деньги больше не спишутся.",
      "Ваш аккаунт, заказы и всё бесплатное на сайте остаются как есть."] },
    ready: { subject: "Открыто новое чтение «Компас»", title: "Открыто новое чтение «Компас»", button: "Запросить чтение", lines: [
      "Запросите его на странице подписки, и оно придёт на почту.",
      "Вас ждёт не больше одного чтения. Если вы не запросите его к сроку следующего, следующее не добавится."] },
    soon: { subject: "Ваша подписка продлится {date}", title: "Ваша подписка продлится {date}", button: "Моя подписка", lines: [
      "{date} за подписку {plan} на следующие 30 дней спишется {price}.",
      "Если хотите остаться, ничего делать не нужно. До этого дня можно сменить тариф или отменить подписку на странице подписки."] },
  },
};

type Row = {
  id: string; tier: Tier; status: string; start: number | null; until: number | null; cancel: number; next: Tier | null; manage: string | null; email: string; lang: string;
  currency: string; price: number | null; pay: string | null; paid: number | null; paidIn: string | null; reason: string | null; credit: string | null; ever: number;
};

/** The payment's receipt, read from Whop; without an answer the email goes without it (it says the amount itself). */
async function receiptAt(env: Env, id: string, lang: Lang) {
  const p = await whop<PaidPayment>(env, "GET", `/payments/${encodeURIComponent(id)}`).catch(() => null);
  return p && receiptFor({ env }, p, lang);
}

type OpenPayment = { id: string; recovery_url?: string | null };
/** Whop's page where the member approves an unpaid payment their bank stopped (3D Secure); null when it is not that. */
async function approvalPage(env: Env, membership: string) {
  const list = await whop<{ data?: OpenPayment[] }>(env, "GET", `/payments?membership_id=${encodeURIComponent(membership)}&status=open&first=1`).catch(() => null);
  const id = list?.data?.[0]?.id;
  // the list never carries the link: only a payment read by itself does
  const p = id ? await whop<OpenPayment>(env, "GET", `/payments/${encodeURIComponent(id)}`).catch(() => null) : null;
  return p?.recovery_url?.startsWith("https://") ? p.recovery_url : null;
}

/** Tells the member what they have not been told yet about this membership. Never throws: nothing waits for an email. */
export async function tellMember(env: Env, id: string, now = Math.floor(Date.now() / 1000)) {
  try {
    const month = "p.membership_id = m.id AND p.paid_at >= m.period_start - 86400 AND p.refunded < p.usd - 0.005 AND COALESCE(p.reason, '') <> 'variant_change' ORDER BY p.paid_at DESC LIMIT 1";
    const m = await env.DB.prepare(`SELECT m.id, m.tier, m.status, m.period_start AS start, m.period_end AS until, m.cancel_at_end AS cancel, m.next_tier AS next, m.currency, m.price, m.manage_url AS manage,
        u.email, COALESCE(u.contact_lang, u.lang) AS lang,
        (SELECT p.id FROM membership_payments p WHERE ${month}) AS pay, (SELECT COALESCE(p.amount, p.usd) FROM membership_payments p WHERE ${month}) AS paid, (SELECT p.currency FROM membership_payments p WHERE ${month}) AS paidIn, (SELECT p.reason FROM membership_payments p WHERE ${month}) AS reason,
        (SELECT c.id FROM credits c WHERE c.membership_id = m.id AND c.status = 'ready' LIMIT 1) AS credit,
        EXISTS (SELECT 1 FROM membership_payments p WHERE p.membership_id = m.id) AS ever
      FROM memberships m JOIN users u ON u.id = m.user_id WHERE m.id = ?`).bind(id).first<Row>();
    if (!m || !m.ever) return;
    const lang = langOf(m.lang), w = W[lang];
    const day = m.until ? new Intl.DateTimeFormat(TAG[lang], { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(m.until * 1000)).replace(/\s*г\.$/, "") : ""; // Russian's "г." would end the sentence twice
    const v: Record<string, string> = {
      brand: env.MAIL_NAME, tier: NAME[m.tier], next: m.next ? NAME[m.next] : "", plan: NAME[m.next ?? m.tier], date: day,
      price: money(m.price ?? 0, m.currency, lang), paid: money(m.paid ?? m.price ?? 0, m.paidIn ?? m.currency, lang),
    };
    const page = `${env.SITE_ORIGIN}/${lang}/membership/`;
    const tell = (key: string, mail: Mail, url = page, payment?: string) => once({ env }, `ms:${key}`, async () => toBuyer({ env }, m.email, buyerMail({ env }, lang, {
      subject: fill(mail.subject, v), title: fill(mail.title, v), lines: [...mail.lines.map((l) => fill(l, v)), w.reply], why: fill(w.why, v), link: { url, text: mail.button }, receipt: payment ? await receiptAt(env, payment, lang) : null,
    })));

    // what was taken back can be chosen again, and is told again
    await env.DB.prepare(`DELETE FROM sent_mails WHERE (key = ?1 AND ?2 = 0) OR (key IN (?3, ?4) AND key <> ?5)`)
      .bind(`ms:cancel:${m.id}`, m.cancel, `ms:change:${m.id}:plus`, `ms:change:${m.id}:premium`, `ms:change:${m.id}:${m.next ?? ""}`).run();

    if (m.status === "past_due") {
      const url = await approvalPage(env, m.id), asked = `verify:${m.id}:${m.until}`;
      if (url) await tell(asked, w.verify, url);
      // once asked to approve this month's payment, "we could not charge your card" would only confuse
      else if (!(await env.DB.prepare("SELECT 1 FROM sent_mails WHERE key = ?").bind(`ms:${asked}`).first())) await tell(`late:${m.id}:${m.until}`, w.late, m.manage ?? page);
      return;
    }
    if (m.status !== "active" && m.status !== "trialing") { await tell(`ended:${m.id}`, w.ended); return; }
    if (m.pay) await tell(`paid:${m.pay}`, m.reason === "subscription_create" ? w.started : w.renewed, page, m.pay);
    // the month's first reading is in the email about its payment
    if (m.credit && !m.credit.endsWith(":0")) await tell(`ready:${m.credit}`, w.ready);
    if (m.cancel) await tell(`cancel:${m.id}`, w.cancelled);
    else if (m.next) await tell(`change:${m.id}:${m.next}`, w.change);
    // named by the month's start, which stays the same however often it is read again
    if (!m.cancel && m.until && m.until > now && m.until <= now + 86400) await tell(`soon:${m.id}:${m.start}`, w.soon);
  } catch (e) {
    console.error("membership mail", e instanceof Error ? e.message : String(e));
  }
}
