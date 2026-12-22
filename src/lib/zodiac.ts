import type { Locale } from "../i18n/locales";

export const SIGN_SLUGS = [
  "aries",
  "taurus",
  "gemini",
  "cancer",
  "leo",
  "virgo",
  "libra",
  "scorpio",
  "sagittarius",
  "capricorn",
  "aquarius",
  "pisces",
] as const;
export type SignSlug = (typeof SIGN_SLUGS)[number];

/** Sign names per language. English names also match the shop's per-sign readings (readingForSign). */
export const SIGN_NAMES: Record<Locale, Record<SignSlug, string>> = {
  en: {
    aries: "Aries", taurus: "Taurus", gemini: "Gemini", cancer: "Cancer", leo: "Leo", virgo: "Virgo",
    libra: "Libra", scorpio: "Scorpio", sagittarius: "Sagittarius", capricorn: "Capricorn", aquarius: "Aquarius", pisces: "Pisces",
  },
  es: {
    aries: "Aries", taurus: "Tauro", gemini: "Géminis", cancer: "Cáncer", leo: "Leo", virgo: "Virgo",
    libra: "Libra", scorpio: "Escorpio", sagittarius: "Sagitario", capricorn: "Capricornio", aquarius: "Acuario", pisces: "Piscis",
  },
  tr: {
    aries: "Koç", taurus: "Boğa", gemini: "İkizler", cancer: "Yengeç", leo: "Aslan", virgo: "Başak",
    libra: "Terazi", scorpio: "Akrep", sagittarius: "Yay", capricorn: "Oğlak", aquarius: "Kova", pisces: "Balık",
  },
  ar: {
    aries: "الحمل", taurus: "الثور", gemini: "الجوزاء", cancer: "السرطان", leo: "الأسد", virgo: "العذراء",
    libra: "الميزان", scorpio: "العقرب", sagittarius: "القوس", capricorn: "الجدي", aquarius: "الدلو", pisces: "الحوت",
  },
  ru: {
    aries: "Овен", taurus: "Телец", gemini: "Близнецы", cancer: "Рак", leo: "Лев", virgo: "Дева",
    libra: "Весы", scorpio: "Скорпион", sagittarius: "Стрелец", capricorn: "Козерог", aquarius: "Водолей", pisces: "Рыбы",
  },
};

/** Tropical zodiac date ranges as [month, day] start and end, used for the localized date label. */
export const SIGN_DATES: Record<SignSlug, [[number, number], [number, number]]> = {
  aries: [[3, 21], [4, 19]],
  taurus: [[4, 20], [5, 20]],
  gemini: [[5, 21], [6, 20]],
  cancer: [[6, 21], [7, 22]],
  leo: [[7, 23], [8, 22]],
  virgo: [[8, 23], [9, 22]],
  libra: [[9, 23], [10, 22]],
  scorpio: [[10, 23], [11, 21]],
  sagittarius: [[11, 22], [12, 21]],
  capricorn: [[12, 22], [1, 19]],
  aquarius: [[1, 20], [2, 18]],
  pisces: [[2, 19], [3, 20]],
};

export function signDateRange(slug: SignSlug, localeTag: string): string {
  const fmt = new Intl.DateTimeFormat(localeTag, { month: "short", day: "numeric", timeZone: "UTC" });
  const [[m1, d1], [m2, d2]] = SIGN_DATES[slug];
  return `${fmt.format(Date.UTC(2000, m1 - 1, d1))} – ${fmt.format(Date.UTC(2000, m2 - 1, d2))}`;
}

export const signIcon = (slug: SignSlug) => `/images/zodiac/${slug}.svg`;
