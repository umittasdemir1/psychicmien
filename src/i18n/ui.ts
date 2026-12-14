import { DEFAULT_LOCALE, type Locale } from "./locales";

/**
 * Interface strings. English is the source and is complete; other languages may leave keys out and fall back to
 * English. Long-form content (horoscopes, guides) does not live here.
 */
const en = {
  "nav.home": "Home",
  "nav.readings": "Readings",
  "nav.horoscope": "Horoscopes",
  "nav.language": "Language",
  "cta.getReading": "Get your personal reading",
  "cta.getThisReading": "Get this reading",
  "cta.viewAll": "See all readings",
  "home.title": "Clarity for love, career and what comes next",
  "home.subtitle": "Personal written readings from an experienced psychic, delivered the same day.",
  "home.trust.sales": "{n} readings delivered",
  "home.trust.reviews": "{n} reviews",
  "home.trust.rating": "{n} average rating",
  "home.featured": "Popular readings",
  "home.signs": "Your horoscope today",
  "readings.title": "Readings",
  "readings.subtitle": "Choose a reading. You order and pay securely on Etsy.",
  "readings.empty": "Readings are loading. Please check back shortly.",
  "horoscope.title": "Daily horoscopes",
  "horoscope.subtitle": "Pick your sign for today's horoscope.",
  "horoscope.today": "Today's horoscope",
  "horoscope.pending": "Today's horoscope is on its way. Please check back soon.",
  "horoscope.signReading": "Want to go deeper? Get a personal {sign} tarot reading.",
  "footer.entertainment": "For entertainment purposes only. You must be 18 or older.",
  "footer.affiliate": "Some links on this site are affiliate links. We may earn a commission at no extra cost to you.",
  "notFound.title": "Page not found",
  "notFound.back": "Back to the home page",
} as const;

export type UiKey = keyof typeof en;
type Strings = Partial<Record<UiKey, string>>;

const es: Strings = {
  "nav.home": "Inicio",
  "nav.readings": "Lecturas",
  "nav.horoscope": "Horóscopos",
  "nav.language": "Idioma",
  "cta.getReading": "Obtén tu lectura personal",
  "cta.getThisReading": "Quiero esta lectura",
  "cta.viewAll": "Ver todas las lecturas",
  "home.title": "Claridad para el amor, el trabajo y lo que viene",
  "home.subtitle": "Lecturas personales por escrito de una vidente con experiencia, entregadas el mismo día.",
  "home.trust.sales": "{n} lecturas entregadas",
  "home.trust.reviews": "{n} reseñas",
  "home.trust.rating": "{n} de valoración media",
  "home.featured": "Lecturas populares",
  "home.signs": "Tu horóscopo de hoy",
  "readings.title": "Lecturas",
  "readings.subtitle": "Elige una lectura. El pedido y el pago se hacen de forma segura en Etsy.",
  "readings.empty": "Las lecturas se están cargando. Vuelve en un momento.",
  "horoscope.title": "Horóscopo diario",
  "horoscope.subtitle": "Elige tu signo para ver el horóscopo de hoy.",
  "horoscope.today": "Horóscopo de hoy",
  "horoscope.pending": "El horóscopo de hoy llegará pronto. Vuelve en un rato.",
  "horoscope.signReading": "¿Quieres profundizar? Pide una lectura de tarot personal para {sign}.",
  "footer.entertainment": "Solo con fines de entretenimiento. Debes ser mayor de 18 años.",
  "footer.affiliate": "Algunos enlaces de este sitio son de afiliados. Podemos recibir una comisión sin coste adicional para ti.",
  "notFound.title": "Página no encontrada",
  "notFound.back": "Volver al inicio",
};

const tr: Strings = {
  "nav.home": "Ana sayfa",
  "nav.readings": "Okumalar",
  "nav.horoscope": "Burçlar",
  "nav.language": "Dil",
  "cta.getReading": "Kişisel okumanı al",
  "cta.getThisReading": "Bu okumayı al",
  "cta.viewAll": "Tüm okumaları gör",
  "home.title": "Aşk, kariyer ve sırada ne olduğu için netlik",
  "home.subtitle": "Deneyimli bir medyumdan aynı gün teslim edilen kişisel, yazılı okumalar.",
  "home.trust.sales": "{n} okuma teslim edildi",
  "home.trust.reviews": "{n} yorum",
  "home.trust.rating": "{n} ortalama puan",
  "home.featured": "Popüler okumalar",
  "home.signs": "Bugünkü burç yorumun",
  "readings.title": "Okumalar",
  "readings.subtitle": "Bir okuma seç. Sipariş ve ödeme güvenle Etsy'de yapılır.",
  "readings.empty": "Okumalar yükleniyor. Lütfen biraz sonra tekrar bak.",
  "horoscope.title": "Günlük burç yorumları",
  "horoscope.subtitle": "Bugünkü yorum için burcunu seç.",
  "horoscope.today": "Bugünkü burç yorumu",
  "horoscope.pending": "Bugünkü yorum yolda. Lütfen biraz sonra tekrar bak.",
  "horoscope.signReading": "Daha derine inmek ister misin? {sign} için kişisel tarot okuması al.",
  "footer.entertainment": "Yalnızca eğlence amaçlıdır. 18 yaşından büyük olmalısın.",
  "footer.affiliate": "Bu sitedeki bazı linkler ortaklık linkidir. Sana ek maliyeti olmadan komisyon kazanabiliriz.",
  "notFound.title": "Sayfa bulunamadı",
  "notFound.back": "Ana sayfaya dön",
};

const ar: Strings = {
  "nav.home": "الرئيسية",
  "nav.readings": "القراءات",
  "nav.horoscope": "الأبراج",
  "nav.language": "اللغة",
  "cta.getReading": "احصل على قراءتك الشخصية",
  "cta.getThisReading": "اطلب هذه القراءة",
  "cta.viewAll": "عرض كل القراءات",
  "home.title": "وضوح في الحب والعمل وما هو قادم",
  "home.subtitle": "قراءات شخصية مكتوبة من وسيطة روحية ذات خبرة، تُسلَّم في اليوم نفسه.",
  "home.trust.sales": "{n} قراءة تم تسليمها",
  "home.trust.reviews": "{n} تقييم",
  "home.trust.rating": "{n} متوسط التقييم",
  "home.featured": "القراءات الأكثر طلبًا",
  "home.signs": "برجك اليوم",
  "readings.title": "القراءات",
  "readings.subtitle": "اختر قراءة. يتم الطلب والدفع بأمان عبر Etsy.",
  "readings.empty": "جارٍ تحميل القراءات. يُرجى العودة بعد قليل.",
  "horoscope.title": "الأبراج اليومية",
  "horoscope.subtitle": "اختر برجك لقراءة توقعات اليوم.",
  "horoscope.today": "توقعات اليوم",
  "horoscope.pending": "توقعات اليوم في الطريق. يُرجى العودة بعد قليل.",
  "horoscope.signReading": "هل تريد التعمق أكثر؟ احصل على قراءة تاروت شخصية لبرج {sign}.",
  "footer.entertainment": "لأغراض الترفيه فقط. يجب أن يكون عمرك 18 عامًا أو أكثر.",
  "footer.affiliate": "بعض الروابط في هذا الموقع روابط تسويق بالعمولة، وقد نحصل على عمولة دون أي تكلفة إضافية عليك.",
  "notFound.title": "الصفحة غير موجودة",
  "notFound.back": "العودة إلى الصفحة الرئيسية",
};

const ru: Strings = {
  "nav.home": "Главная",
  "nav.readings": "Расклады",
  "nav.horoscope": "Гороскопы",
  "nav.language": "Язык",
  "cta.getReading": "Получить личный расклад",
  "cta.getThisReading": "Заказать этот расклад",
  "cta.viewAll": "Все расклады",
  "home.title": "Ясность в любви, карьере и в том, что ждёт впереди",
  "home.subtitle": "Личные письменные расклады от опытного экстрасенса с доставкой в тот же день.",
  "home.trust.sales": "Выполнено раскладов: {n}",
  "home.trust.reviews": "Отзывов: {n}",
  "home.trust.rating": "Средняя оценка: {n}",
  "home.featured": "Популярные расклады",
  "home.signs": "Ваш гороскоп на сегодня",
  "readings.title": "Расклады",
  "readings.subtitle": "Выберите расклад. Заказ и оплата проходят безопасно на Etsy.",
  "readings.empty": "Расклады загружаются. Загляните чуть позже.",
  "horoscope.title": "Ежедневные гороскопы",
  "horoscope.subtitle": "Выберите свой знак, чтобы прочитать гороскоп на сегодня.",
  "horoscope.today": "Гороскоп на сегодня",
  "horoscope.pending": "Гороскоп на сегодня скоро появится. Загляните чуть позже.",
  "horoscope.signReading": "Хотите узнать больше? Закажите личный расклад Таро для знака {sign}.",
  "footer.entertainment": "Только в развлекательных целях. Вам должно быть 18 лет или больше.",
  "footer.affiliate": "Некоторые ссылки на сайте партнёрские. Мы можем получать комиссию без дополнительных затрат для вас.",
  "notFound.title": "Страница не найдена",
  "notFound.back": "На главную",
};

const STRINGS: Record<Locale, Strings> = { en, es, tr, ar, ru };

/** Returns a translator for one locale; `{name}` placeholders are filled from `vars`. Missing keys fall back to English. */
export function useT(lang: Locale) {
  return (key: UiKey, vars: Record<string, string | number> = {}) => {
    const s = STRINGS[lang][key] ?? STRINGS[DEFAULT_LOCALE][key] ?? key;
    return s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
  };
}
