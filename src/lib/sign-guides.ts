/**
 * The texts of the astrology pages beside the daily horoscope (src/data/sign-guides/, written and edited by hand):
 * rising signs, compatibility, gift ideas. A text missing in a language falls back to English; one missing everywhere is left out.
 */
import type { Locale } from "../i18n/locales";
import { SIGN_GUIDES_UI_EN, pairSlug } from "./sign-guides-source";
import type { SignSlug } from "./zodiac";

export interface RisingText { summary: string; text: string; love: string }
export interface GiftText { summary: string; text: string; ideas: { name: string; why: string }[]; avoid: string }
export interface PairText { verdict: string; love: string; friendship: string; work: string; clash: string }
export type SignGuidesUi = Record<keyof typeof SIGN_GUIDES_UI_EN, string>;
interface File { ui?: SignGuidesUi; rising?: Record<string, RisingText>; gifts?: Record<string, GiftText>; pairs?: Record<string, PairText> }

const files = import.meta.glob<File>("../data/sign-guides/*.json", { eager: true, import: "default" });
const fileOf = (lang: Locale): File => files[`../data/sign-guides/${lang}.json`] ?? {};

export function signGuides(lang: Locale) {
  const own = fileOf(lang), en = fileOf("en");
  return {
    ui: { ...SIGN_GUIDES_UI_EN, ...own.ui } as SignGuidesUi,
    rising: (s: SignSlug) => (own.rising ?? en.rising)?.[s],
    gift: (s: SignSlug) => (own.gifts ?? en.gifts)?.[s],
    pair: (a: SignSlug, b: SignSlug) => (own.pairs ?? en.pairs)?.[pairSlug(a, b)],
  };
}
