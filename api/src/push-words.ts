/** The words of the automatic notifications, in the site's five languages. No "same day" promises, no hype. */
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

const TODAY: Record<Lang, string> = { en: "{sign} today", es: "{sign} hoy", tr: "{sign} burcu bugün", ar: "برج {sign} اليوم", ru: "{sign}: гороскоп на сегодня" };
export const dailyWords = (lang: Lang, sign: string, line: string): Words =>
  ({ title: TODAY[lang].replace("{sign}", SIGNS[lang][SIGN_IDS.indexOf(sign)]), body: line });

export const AUTO: Record<"ready" | "refund" | "coupon", Record<Lang, Words>> = {
  ready: {
    en: { title: "Your reading is ready", body: "We sent it to your email." },
    es: { title: "Tu lectura está lista", body: "Te la enviamos por correo." },
    tr: { title: "Okuman hazır", body: "E-posta adresine gönderdik." },
    ar: { title: "قراءتك جاهزة", body: "أرسلناها إلى بريدك الإلكتروني." },
    ru: { title: "Ваше чтение готово", body: "Мы отправили его вам на почту." },
  },
  refund: {
    en: { title: "Your refund request was answered", body: "Open your order to see the result." },
    es: { title: "Respondimos a tu solicitud de reembolso", body: "Abre tu pedido para ver el resultado." },
    tr: { title: "İade talebin sonuçlandı", body: "Sonucu görmek için siparişini aç." },
    ar: { title: "تم الرد على طلب الاسترداد", body: "افتح طلبك لمعرفة النتيجة." },
    ru: { title: "Мы ответили на ваш запрос о возврате", body: "Откройте заказ, чтобы увидеть результат." },
  },
  coupon: {
    en: { title: "You have a new coupon", body: "It is in the menu, under My coupons." },
    es: { title: "Tienes un cupón nuevo", body: "Está en el menú, en Mis cupones." },
    tr: { title: "Yeni bir kuponun var", body: "Menüde, Kuponlarım bölümünde." },
    ar: { title: "لديك قسيمة جديدة", body: "تجدها في القائمة، ضمن قسائمي." },
    ru: { title: "У вас новый купон", body: "Он в меню, в разделе «Мои купоны»." },
  },
};

/** "{off} off all readings" in each language. The panel offers the same words (its src/lib/wizy/push-words.ts). */
export function saleWords(type: string, amount: number): Record<Lang, Words> {
  const usd = `$${amount % 1 ? amount.toFixed(2) : amount}`;
  const off = type === "percent" ? `${amount}%` : usd;
  return {
    en: { title: `${off} off all readings`, body: "The sale has started. Prices are already lower on the site." },
    es: { title: `${off} de descuento en todas las lecturas`, body: "La rebaja ha empezado. Los precios ya han bajado en la web." },
    tr: { title: `Bütün okumalarda ${type === "percent" ? `%${amount}` : usd} indirim`, body: "İndirim başladı. Fiyatlar sitede düştü." },
    ar: { title: `خصم ${off} على جميع القراءات`, body: "بدأ التخفيض. الأسعار أقل الآن على الموقع." },
    ru: { title: `Скидка ${off} на все чтения`, body: "Распродажа началась. Цены на сайте уже ниже." },
  };
}
