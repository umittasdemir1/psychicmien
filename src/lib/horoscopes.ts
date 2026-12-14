/**
 * Daily horoscopes, written by scripts/generate-horoscopes.ts (GitHub Actions, once a day) into
 * src/data/horoscopes/daily.json and read at build time.
 */
import file from "../data/horoscopes/daily.json";
import type { Locale } from "../i18n/locales";
import type { SignSlug } from "./zodiac";

export interface DailyHoroscopes {
  /** The day the texts are for (yyyy-mm-dd, UTC). Null until the first run. */
  date: string | null;
  generatedAt: string | null;
  texts: Partial<Record<Locale, Partial<Record<SignSlug, string>>>>;
}

export const daily = file as DailyHoroscopes;

export const horoscopeFor = (lang: Locale, sign: SignSlug): string | undefined => daily.texts[lang]?.[sign];
