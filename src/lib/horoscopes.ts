/**
 * Daily horoscopes, written by scripts/generate-horoscopes.ts (GitHub Actions) into src/data/horoscopes/daily.json and
 * read at build time. The file holds the current day and the two after it, written ahead: GitHub starts its scheduled
 * jobs hours late, so each page carries its own day and the next and turns by itself at midnight (NextDay.astro).
 */
import file from "../data/horoscopes/daily.json";
import type { Locale } from "../i18n/locales";
import { ZODIAC_FACTS } from "./guides-source";
import { SIGN_SLUGS, type SignSlug } from "./zodiac";

/** The parts of a day's horoscope, in the order shown (scripts/generate-horoscopes.ts writes the same ones). */
export const HOROSCOPE_PARTS = ["general", "love", "work", "mood"] as const;
export type HoroscopeText = Record<(typeof HOROSCOPE_PARTS)[number], string>;

export interface HoroscopeDay {
  /** The day the texts are for (yyyy-mm-dd). */
  date: string;
  generatedAt: string;
  texts: Partial<Record<Locale, Partial<Record<SignSlug, HoroscopeText>>>>;
  /** The morning notification; its title goes on after the reader's name ("…, money is leaving today"). */
  push?: Partial<Record<Locale, Partial<Record<SignSlug, { title: string; body: string }>>>>;
}

/** Whose midnight counts: one clock where a language's readers share it, otherwise each visitor's own. */
export const DAY_ZONE: Partial<Record<Locale, string>> = { ar: "Asia/Riyadh", tr: "Europe/Istanbul", ru: "Europe/Moscow" };

const days = [...(file as unknown as { days: HoroscopeDay[] }).days].sort((a, b) => a.date.localeCompare(b.date));

const plusDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/**
 * The day a language's pages are built for and the one they turn to at midnight, if written already; `turn` is the
 * day of the turn. `ahead` 1 is the page of tomorrow.
 */
export function horoscopeDays(lang: Locale, ahead: 0 | 1 = 0): { now?: HoroscopeDay; next?: HoroscopeDay; turn?: string } {
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: DAY_ZONE[lang] ?? "UTC" }).format(new Date());
  const written = days.filter((d) => d.texts[lang]?.aries?.general);
  if (ahead) {
    const date = plusDays(today, 1);
    return { now: written.find((d) => d.date === date), next: written.find((d) => d.date === plusDays(date, 1)), turn: date };
  }
  const now = written.filter((d) => d.date <= today).at(-1);
  const next = written.find((d) => d.date > (now?.date ?? today));
  return { now, next, turn: next?.date };
}

/** When a day begins, for search engines. */
export const dayStart = (d: HoroscopeDay) => `${d.date}T00:00:00+03:00`;

/** The day's best sign for love, friendship and work: another one each day, from the signs that suit this one. */
export function matchesOfDay(sign: SignSlug, date: string): Record<"love" | "friendship" | "work", SignSlug> {
  const at = SIGN_SLUGS.indexOf(sign);
  const sign_ = (n: number) => SIGN_SLUGS[(at + n + 12) % 12]!;
  const day = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000) + at;
  const pools = {
    // the profile's best matches and the opposite sign
    love: [...(ZODIAC_FACTS[sign]!.matches as SignSlug[]), sign_(6)],
    // the same element, and the signs two away (fire with air, earth with water)
    friendship: [sign_(2), sign_(4), sign_(-2), sign_(8), sign_(-1)],
    // the same way of working (cardinal, fixed, mutable), and the signs that complete it
    work: [sign_(3), sign_(8), sign_(1), sign_(9), sign_(4), sign_(-2), sign_(5)],
  };
  const taken = new Set<SignSlug>();
  const pick = (pool: SignSlug[]) => {
    const free = [...pool.slice(day % pool.length), ...pool.slice(0, day % pool.length)].find((s) => !taken.has(s))!;
    taken.add(free);
    return free;
  };
  return { love: pick(pools.love), friendship: pick(pools.friendship), work: pick(pools.work) };
}

/** Every sign's notification for each day written; where its words are missing, the opening of the text (whole sentences). */
export function horoscopePushes(lang: Locale, room = 170): Record<string, Partial<Record<SignSlug, string | { title: string; body: string }>>> {
  const opening = (text: string) => {
    let out = "";
    for (const { segment } of new Intl.Segmenter(lang, { granularity: "sentence" }).segment(text)) {
      if (out && (out + segment).trimEnd().length > room) break;
      out += segment;
    }
    return out.trim();
  };
  return Object.fromEntries(days.map((d) => [d.date, Object.fromEntries(
    SIGN_SLUGS.flatMap((s) => { const text = d.texts[lang]?.[s]?.general; return text ? [[s, d.push?.[lang]?.[s] ?? opening(text)]] : []; }))]));
}
