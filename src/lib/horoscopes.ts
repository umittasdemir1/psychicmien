/**
 * Daily horoscopes, written by scripts/generate-horoscopes.ts (GitHub Actions) into src/data/horoscopes/daily.json and
 * read at build time. The file holds the current day and the next one, written a day ahead: GitHub starts its scheduled
 * jobs hours late, so the page carries both and turns to the new day by itself at midnight (NextDay.astro).
 */
import file from "../data/horoscopes/daily.json";
import type { Locale } from "../i18n/locales";
import type { SignSlug } from "./zodiac";

export interface HoroscopeDay {
  /** The day the texts are for (yyyy-mm-dd). */
  date: string;
  generatedAt: string;
  texts: Partial<Record<Locale, Partial<Record<SignSlug, string>>>>;
}

/** Whose midnight counts: one clock where a language's readers share it, otherwise each visitor's own. */
export const DAY_ZONE: Partial<Record<Locale, string>> = { ar: "Asia/Riyadh", tr: "Europe/Istanbul", ru: "Europe/Moscow" };

const days = [...(file as { days: HoroscopeDay[] }).days].sort((a, b) => a.date.localeCompare(b.date));

/** The day a language's pages are built for, and the one they turn to at midnight, if it is written already. */
export function horoscopeDays(lang: Locale): { now?: HoroscopeDay; next?: HoroscopeDay } {
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: DAY_ZONE[lang] ?? "UTC" }).format(new Date());
  const written = days.filter((d) => d.texts[lang]);
  const now = written.filter((d) => d.date <= today).at(-1);
  return { now, next: written.find((d) => d.date > (now?.date ?? today)) };
}

/** When a day begins, for search engines. */
export const dayStart = (d: HoroscopeDay) => `${d.date}T00:00:00+03:00`;
