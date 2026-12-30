/** The words of the automatic notifications, in the site's five languages. Titles short (user's choice, 2026-12-24). No "same day" promises, no hype. */
import type { Lang } from "./mails.ts";

export type Words = { title: string; body: string };
export type Texts = Partial<Record<Lang, Words>>;

const SIGNS: Record<Lang, string[]> = {
  en: ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"],
  es: ["Aries", "Tauro", "Géminis", "Cáncer", "Leo", "Virgo", "Libra", "Escorpio", "Sagitario", "Capricornio", "Acuario", "Piscis"],
  tr: ["Koç", "Boğa", "İkizler", "Yengeç", "Aslan", "Başak", "Terazi", "Akrep", "Yay", "Oğlak", "Kova", "Balık"],
  ar: ["الحمل", "الثور", "الجوزاء", "السرطان", "الأسد", "العذراء", "الميزان", "العقرب", "القوس", "الجدي", "الدلو", "الحوت"],
  ru: ["Овен", "Телец", "Близнецы", "Рак", "Лев", "Дева", "Весы", "Скорпион", "Стрелец", "Козерог", "Водолей", "Рыбы"],
};
export const SIGN_IDS = ["aries", "taurus", "gemini", "cancer", "leo", "virgo", "libra", "scorpio", "sagittarius", "capricorn", "aquarius", "pisces"];

const TODAY: Record<Lang, string> = { en: "{sign} today", es: "{sign} hoy", tr: "{sign} burcu bugün", ar: "برج {sign} اليوم", ru: "{sign} сегодня" };
/** The day's words for a sign as the site publishes them: a title that goes on after the reader's name, or only the text's opening. */
export type DayWords = Words | string;
/** A member is called by their first name, anybody else by their sign: "Ümit, bugün paran gidiyor". */
export const dailyWords = (lang: Lang, sign: string, day: DayWords, name?: string | null): Words => {
  const its = SIGNS[lang][SIGN_IDS.indexOf(sign)];
  if (typeof day === "string") return { title: TODAY[lang].replace("{sign}", its), body: day };
  const whole = name?.trim() ?? "";
  // of a long name only the first word, so that the title still shows
  const called = (whole.length > 14 ? whole.split(/\s+/)[0] : whole) || (lang === "ar" ? `برج ${its}` : its);
  return { title: `${called}${lang === "ar" ? "،" : ","} ${day.title}`, body: day.body };
};

export const AUTO: Record<"ready" | "refund" | "coupon" | "last" | "credit" | "skipped", Record<Lang, Words>> = {
  ready: {
    en: { title: "Your reading is ready", body: "We sent it to your email." },
    es: { title: "Tu lectura está lista", body: "Te la enviamos por correo." },
    tr: { title: "Okuman hazır", body: "E-posta adresine gönderdik." },
    ar: { title: "قراءتك جاهزة", body: "أرسلناها إلى بريدك الإلكتروني." },
    ru: { title: "Ваше чтение готово", body: "Мы отправили его вам на почту." },
  },
  refund: {
    en: { title: "Refund request answered", body: "Open your order to see the result." },
    es: { title: "Respuesta a tu reembolso", body: "Abre tu pedido para ver el resultado." },
    tr: { title: "İade talebin sonuçlandı", body: "Sonucu görmek için siparişini aç." },
    ar: { title: "رد على طلب الاسترداد", body: "افتح طلبك لمعرفة النتيجة." },
    ru: { title: "Ответ по возврату", body: "Откройте заказ, чтобы увидеть результат." },
  },
  coupon: {
    en: { title: "New coupon for you", body: "It is in your account, under My coupons." },
    es: { title: "Nuevo cupón para ti", body: "Está en tu cuenta, en Mis cupones." },
    tr: { title: "Yeni kuponun var", body: "Hesabında, Kuponlarım bölümünde." },
    ar: { title: "قسيمة جديدة لك", body: "تجدها في حسابك، ضمن قسائمي." },
    ru: { title: "У вас новый купон", body: "Он в вашем аккаунте, в разделе «Мои купоны»." },
  },
  // a member's own coupon, on its last day
  last: {
    en: { title: "Your coupon ends soon", body: "Last day. It is in your account, under My coupons." },
    es: { title: "Tu cupón termina pronto", body: "Último día. Está en tu cuenta, en Mis cupones." },
    tr: { title: "Kuponun bitiyor", body: "Son gün. Hesabında, Kuponlarım bölümünde." },
    ar: { title: "قسيمتك تنتهي قريبًا", body: "اليوم الأخير. تجدها في حسابك، ضمن قسائمي." },
    ru: { title: "Ваш купон скоро закончится", body: "Последний день. Он в вашем аккаунте, в разделе «Мои купоны»." },
  },
  // a membership's reading (membership.ts): a new one waits; the next was not added because one still waits
  credit: {
    en: { title: "Your Compass Reading waits", body: "Ask for it with one tap. It comes by email." },
    es: { title: "Tu Lectura Brújula te espera", body: "Pídela con un toque. Llega a tu correo." },
    tr: { title: "Pusula Okuman seni bekliyor", body: "Tek dokunuşla iste, e-postana gelsin." },
    ar: { title: "قراءة البوصلة في انتظارك", body: "اطلبها بلمسة واحدة وستصلك عبر البريد." },
    ru: { title: "Чтение «Компас» ждёт вас", body: "Запросите его в одно касание, придёт на почту." },
  },
  skipped: {
    en: { title: "Your reading is still waiting", body: "So the new one was not added. Ask for it now." },
    es: { title: "Tu lectura sigue esperando", body: "Por eso no se añadió la nueva. Pídela ahora." },
    tr: { title: "Okuman hâlâ seni bekliyor", body: "Bu yüzden yenisi eklenmedi. Şimdi iste." },
    ar: { title: "قراءتك ما زالت في انتظارك", body: "لذلك لم تُضف القراءة الجديدة. اطلبها الآن." },
    ru: { title: "Ваше чтение всё ещё ждёт", body: "Поэтому новое не добавлено. Запросите его сейчас." },
  },
};

/** "{off} off all readings" in each language. The panel offers the same words (its src/lib/wizy/push-words.ts). */
export function saleWords(type: string, amount: number): Record<Lang, Words> {
  // a flat one is another amount in every currency (#75): its words name none
  if (type !== "percent") return {
    en: { title: "All readings are on sale", body: "The sale has started. Prices are already lower on the site." },
    es: { title: "Todas las lecturas en oferta", body: "Los precios ya han bajado en la web." },
    tr: { title: "İndirim başladı", body: "Bütün okumalarda geçerli. Fiyatlar sitede düştü." },
    ar: { title: "بدأ الخصم", body: "على جميع القراءات. الأسعار أقل الآن على الموقع." },
    ru: { title: "Скидка началась", body: "На все чтения. Цены на сайте уже ниже." },
  };
  const off = `${amount}%`;
  return {
    en: { title: `${off} off all readings`, body: "The sale has started. Prices are already lower on the site." },
    es: { title: `${off} de descuento`, body: "En todas las lecturas. Los precios ya han bajado en la web." },
    tr: { title: `%${amount} indirim başladı`, body: "Bütün okumalarda geçerli. Fiyatlar sitede düştü." },
    ar: { title: `بدأ خصم ${off}`, body: "على جميع القراءات. الأسعار أقل الآن على الموقع." },
    ru: { title: `Скидка ${off}`, body: "На все чтения. Цены на сайте уже ниже." },
  };
}

/** The last day of a sale, or of a public coupon already told about (`code`). */
export function lastWords(type: string, amount: number, code?: string): Record<Lang, Words> {
  const pct = type === "percent", off = pct ? ` ${amount}%` : "";
  return code ? {
    en: { title: pct ? `${amount}% off coupon ends soon` : "Your coupon ends soon", body: `Last day. Code: ${code}. Tap, and it is applied for you at checkout.` },
    es: { title: pct ? `El cupón de ${amount}% termina pronto` : "El cupón termina pronto", body: `Último día. Código: ${code}. Toca y se aplicará solo al pagar.` },
    tr: { title: `${pct ? `%${amount} indirim` : "İndirim"} kuponu bitiyor`, body: `Son gün. Kod: ${code}. Dokun, ödeme sayfasında kendiliğinden uygulansın.` },
    ar: { title: `قسيمة خصم${off} تنتهي قريبًا`, body: `اليوم الأخير. الرمز: ${code}. اضغط وسيُطبَّق تلقائيًا عند الدفع.` },
    ru: { title: `Купон на скидку${off} скоро закончится`, body: `Последний день. Код: ${code}. Нажмите, и он применится сам при оплате.` },
  } : {
    en: { title: pct ? `${amount}% off ends soon` : "The sale ends soon", body: "Last day. After it, prices go back to what they were." },
    es: { title: `El${off ? `${off} de` : ""} descuento termina pronto`, body: "Último día. Después los precios vuelven a ser los de antes." },
    tr: { title: `${pct ? `%${amount} indirim` : "İndirim"} bitiyor`, body: "Son gün. Bitince fiyatlar eski haline dönecek." },
    ar: { title: `${pct ? `خصم${off}` : "الخصم"} ينتهي قريبًا`, body: "اليوم الأخير. بعده تعود الأسعار كما كانت." },
    ru: { title: `Скидка${off} скоро закончится`, body: "Последний день. Потом цены станут прежними." },
  };
}
