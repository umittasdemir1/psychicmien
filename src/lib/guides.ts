/**
 * The guide pages' content (tarot card meanings, zodiac profiles, Turkish coffee reading, the quiz), written once by
 * scripts/write-guides.ts into src/data/guides/{lang}.json and edited by hand since. A part missing in a language falls
 * back to English.
 */
import type { Locale } from "../i18n/locales";
import { MAJOR_ARCANA, tarotName } from "../data/tarot";
import { GUIDE_UI_EN, QUIZ_EN, SUITS, TAROT_SLUGS, type TarotSlug } from "./guides-source";

/** The Minor Arcana also carry their three keywords; the Major Arcana have theirs in src/data/tarot.ts. */
export interface CardText { keys?: string[]; summary: string; upright: string; reversed: string; love: string; career: string; advice: string }
export interface SignText { overview: string; strengths: string[]; challenges: string[]; love: string; work: string }
export interface Step { title: string; text: string }
export interface CoffeeSymbol { id: string; name: string; meaning: string }
export interface CoffeeText { intro: string; prepare: Step[]; read: Step[]; tips: string[]; symbols: CoffeeSymbol[] }
export type GuideUi = Record<keyof typeof GUIDE_UI_EN, string>;
export type Quiz = typeof QUIZ_EN;

interface File {
  ui?: GuideUi & { quiz?: Quiz };
  tarotA?: Record<string, CardText>;
  tarotB?: Record<string, CardText>;
  /** The Minor Arcana, seven cards a part: "tarot-wands-1", … */
  [part: `tarot-${string}`]: Record<string, CardText> | undefined;
  zodiac?: Record<string, SignText>;
  coffee?: CoffeeText;
}

const files = import.meta.glob<File>("../data/guides/*.json", { eager: true, import: "default" });
const fileOf = (lang: Locale): File => files[`../data/guides/${lang}.json`] ?? {};

export function guide(lang: Locale) {
  const f = fileOf(lang);
  const en = fileOf("en");
  const { quiz, ...ui } = f.ui ?? en.ui ?? { ...GUIDE_UI_EN, quiz: QUIZ_EN };
  const cards: Record<string, CardText> = {};
  for (const file of [en, f]) {
    Object.assign(cards, file.tarotA, file.tarotB);
    for (const s of SUITS) Object.assign(cards, file[`tarot-${s}-1`], file[`tarot-${s}-2`]);
  }
  return {
    ui: { ...GUIDE_UI_EN, ...ui } as GuideUi,
    quiz: quiz ?? en.ui?.quiz ?? QUIZ_EN,
    card: (slug: TarotSlug): CardText | undefined => cards[slug],
    sign: (slug: string): SignText | undefined => (f.zodiac ?? en.zodiac)?.[slug],
    coffee: (f.coffee ?? en.coffee) as CoffeeText | undefined,
  };
}

export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));
/** Paragraphs of a text written with blank lines between them. */
export const paras = (s: string | undefined) => (s ?? "").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
export const cardSlug = (n: number) => TAROT_SLUGS[n]!;
/** A card of the 78 by its number: its name, three keywords and one-sentence summary in a language. */
export function tarotCard(n: number, lang: Locale) {
  const major = MAJOR_ARCANA.find((c) => c.n === n), text = guide(lang).card(cardSlug(n));
  return { n, slug: cardSlug(n), name: tarotName(n, lang), keys: major?.keys[lang] ?? text?.keys ?? [], summary: text?.summary ?? major?.meaning[lang] ?? "" };
}
export { SUITS, TAROT_SLUGS, type TarotSlug };
