/**
 * The 22 Major Arcana for the free tarot reading (/{lang}/free-tarot/): each card's number, its Lucide icon and
 * its name in every language. What it says in the draw, and its keywords: src/data/draw/{lang}.json (scripts/write-draw.ts).
 *
 * A card's picture is found by its number: src/assets/tarot/NN-name.png (e.g. 00-fool.png, 17-star.png), our own deck
 * made from docs/cizim/tarot-buyuk-kartlar.md. A card without a picture yet shows its icon.
 */
import type { Locale } from "../i18n/locales";
import { RANKS, SUITS, type Suit } from "../lib/guides-source";

export type TarotIcon =
  | "book-open" | "flower-2" | "crown" | "key" | "heart" | "shield" | "infinity" | "lamp" | "ship-wheel" | "scale"
  | "hourglass" | "sprout" | "droplets" | "link" | "zap" | "moon" | "sun" | "bell";

export interface TarotCard {
  n: number;
  /** Shown while the card has no picture in src/assets/tarot/. */
  icon: TarotIcon;
  name: Record<Locale, string>;
}

/** The deck's pictures by card number, from the files in src/assets/tarot/ named NN-….png (majors) or .webp (minors). */
const pictures = import.meta.glob<{ default: ImageMetadata }>("../assets/tarot/[0-9][0-9]-*.{png,webp}", { eager: true });
export const tarotPicture = (n: number): ImageMetadata | undefined =>
  Object.entries(pictures).find(([path]) => path.split("/").pop()!.startsWith(`${String(n).padStart(2, "0")}-`))?.[1].default;

/**
 * What each card answers upright in the yes-or-no reading: never our own opinion but what most published lists say
 * (user's rule, 2026-12-23), counted card by card in docs/icerik/tarot-evet-hayir.md; where they split evenly, maybe. A reversed
 * card is a no (the common rule). Of three cards two or more yes are a yes, two or more no a no, otherwise not clear.
 */
export type TarotAnswer = "yes" | "no" | "maybe";
export const YES_NO: Record<number, TarotAnswer> = {
  0: "yes", 1: "yes", 2: "maybe", 3: "yes", 4: "yes", 5: "yes", 6: "yes", 7: "yes", 8: "yes", 9: "maybe", 10: "yes",
  11: "maybe", 12: "maybe", 13: "no", 14: "yes", 15: "no", 16: "no", 17: "yes", 18: "no", 19: "yes", 20: "yes",
  21: "yes",
  ...Object.fromEntries([
    //          ace    two     three  four    five   six     seven    eight  nine     ten    page     knight   queen    king
    /* wands */ "yes", "yes", "yes", "yes", "no", "yes", "no", "yes", "maybe", "no", "yes", "yes", "yes", "yes",
    /* cups */ "yes", "yes", "yes", "no", "no", "yes", "maybe", "no", "yes", "yes", "yes", "yes", "yes", "yes",
    /* swords */ "yes", "maybe", "no", "maybe", "no", "yes", "no", "no", "no", "no", "maybe", "yes", "yes", "yes",
    /* pentacles */ "yes", "maybe", "yes", "no", "no", "yes", "maybe", "yes", "yes", "yes", "yes", "yes", "yes", "yes",
  ].map((a, i) => [22 + i, a as TarotAnswer])),
};

/** The Minor Arcana's names (22-77, in the order of TAROT_SLUGS): rank and suit put together as each language says it. */
const NAMES: Record<Locale, { ranks: string; suits: Record<Suit, string>; name: (rank: string, suit: string) => string }> = {
  en: { ranks: "Ace Two Three Four Five Six Seven Eight Nine Ten Page Knight Queen King", suits: { wands: "Wands", cups: "Cups", swords: "Swords", pentacles: "Pentacles" }, name: (r, s) => `${r} of ${s}` },
  es: { ranks: "As Dos Tres Cuatro Cinco Seis Siete Ocho Nueve Diez Sota Caballero Reina Rey", suits: { wands: "Bastos", cups: "Copas", swords: "Espadas", pentacles: "Oros" }, name: (r, s) => `${r} de ${s}` },
  tr: { ranks: "Ası İkilisi Üçlüsü Dörtlüsü Beşlisi Altılısı Yedilisi Sekizlisi Dokuzlusu Onlusu Prensi Şövalyesi Kraliçesi Kralı", suits: { wands: "Değnek", cups: "Kupa", swords: "Kılıç", pentacles: "Tılsım" }, name: (r, s) => `${s} ${r}` },
  ar: { ranks: "آس اثنان ثلاثة أربعة خمسة ستة سبعة ثمانية تسعة عشرة غلام فارس ملكة ملك", suits: { wands: "العصي", cups: "الكؤوس", swords: "السيوف", pentacles: "الخماسيات" }, name: (r, s) => (/^(آس|غلام|فارس|ملك)/.test(r) ? `${r} ${s}` : `${r} من ${s}`) },
  ru: { ranks: "Туз Двойка Тройка Четвёрка Пятёрка Шестёрка Семёрка Восьмёрка Девятка Десятка Паж Рыцарь Королева Король", suits: { wands: "Жезлов", cups: "Кубков", swords: "Мечей", pentacles: "Пентаклей" }, name: (r, s) => `${r} ${s}` },
};

/** A card's name by its number, of all 78. */
export function tarotName(n: number, lang: Locale): string {
  if (n < 22) return MAJOR_ARCANA.find((c) => c.n === n)!.name[lang];
  const w = NAMES[lang], i = n - 22;
  return w.name(w.ranks.split(" ")[i % RANKS.length]!, w.suits[SUITS[Math.floor(i / RANKS.length)]!]);
}

export const MAJOR_ARCANA: TarotCard[] = [
  {
    n: 0, icon: "sun",
    name: { en: "The Fool", es: "El Loco", tr: "Deli", ar: "الأحمق", ru: "Шут" },
  },
  {
    n: 1, icon: "infinity",
    name: { en: "The Magician", es: "El Mago", tr: "Büyücü", ar: "الساحر", ru: "Маг" },
  },
  {
    n: 2, icon: "book-open",
    name: { en: "The High Priestess", es: "La Sacerdotisa", tr: "Başrahibe", ar: "الكاهنة العليا", ru: "Верховная Жрица" },
  },
  {
    n: 3, icon: "flower-2",
    name: { en: "The Empress", es: "La Emperatriz", tr: "İmparatoriçe", ar: "الإمبراطورة", ru: "Императрица" },
  },
  {
    n: 4, icon: "crown",
    name: { en: "The Emperor", es: "El Emperador", tr: "İmparator", ar: "الإمبراطور", ru: "Император" },
  },
  {
    n: 5, icon: "key",
    name: { en: "The Hierophant", es: "El Sumo Sacerdote", tr: "Aziz", ar: "الكاهن الأعظم", ru: "Иерофант" },
  },
  {
    n: 6, icon: "heart",
    name: { en: "The Lovers", es: "Los Enamorados", tr: "Aşıklar", ar: "العاشقان", ru: "Влюблённые" },
  },
  {
    n: 7, icon: "shield",
    name: { en: "The Chariot", es: "El Carro", tr: "Savaş Arabası", ar: "العربة", ru: "Колесница" },
  },
  {
    n: 8, icon: "infinity",
    name: { en: "Strength", es: "La Fuerza", tr: "Güç", ar: "القوة", ru: "Сила" },
  },
  {
    n: 9, icon: "lamp",
    name: { en: "The Hermit", es: "El Ermitaño", tr: "Ermiş", ar: "الناسك", ru: "Отшельник" },
  },
  {
    n: 10, icon: "ship-wheel",
    name: { en: "Wheel of Fortune", es: "La Rueda de la Fortuna", tr: "Kader Çarkı", ar: "عجلة الحظ", ru: "Колесо Фортуны" },
  },
  {
    n: 11, icon: "scale",
    name: { en: "Justice", es: "La Justicia", tr: "Adalet", ar: "العدالة", ru: "Справедливость" },
  },
  {
    n: 12, icon: "hourglass",
    name: { en: "The Hanged Man", es: "El Colgado", tr: "Asılan Adam", ar: "المعلَّق", ru: "Повешенный" },
  },
  {
    n: 13, icon: "sprout",
    name: { en: "Death", es: "La Muerte", tr: "Ölüm", ar: "الموت", ru: "Смерть" },
  },
  {
    n: 14, icon: "droplets",
    name: { en: "Temperance", es: "La Templanza", tr: "Denge", ar: "الاعتدال", ru: "Умеренность" },
  },
  {
    n: 15, icon: "link",
    name: { en: "The Devil", es: "El Diablo", tr: "Şeytan", ar: "الشيطان", ru: "Дьявол" },
  },
  {
    n: 16, icon: "zap",
    name: { en: "The Tower", es: "La Torre", tr: "Kule", ar: "البرج", ru: "Башня" },
  },
  {
    n: 17, icon: "droplets",
    name: { en: "The Star", es: "La Estrella", tr: "Yıldız", ar: "النجمة", ru: "Звезда" },
  },
  {
    n: 18, icon: "moon",
    name: { en: "The Moon", es: "La Luna", tr: "Ay", ar: "القمر", ru: "Луна" },
  },
  {
    n: 19, icon: "sun",
    name: { en: "The Sun", es: "El Sol", tr: "Güneş", ar: "الشمس", ru: "Солнце" },
  },
  {
    n: 20, icon: "bell",
    name: { en: "Judgement", es: "El Juicio", tr: "Mahkeme", ar: "الحكم", ru: "Суд" },
  },
  {
    n: 21, icon: "crown",
    name: { en: "The World", es: "El Mundo", tr: "Dünya", ar: "العالم", ru: "Мир" },
  },
];
