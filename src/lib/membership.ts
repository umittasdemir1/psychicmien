/** The membership pages' words with their prices filled in (built only while membershipsOn, src/config/site.ts). */
import { holdSign, MEMBERSHIPS, membershipsOn } from "../config/site";
import { LOCALES, LOCALE_META, type Locale } from "../i18n/locales";
import { MEMBERSHIP_WORDS, type MembershipKey } from "../i18n/membership";

export const membershipPaths = () => (membershipsOn ? LOCALES.map((lang) => ({ params: { lang } })) : []);

/** What the page holds until the browser knows the visitor's country (site/currency.js). */
export const usd = (lang: Locale, amount: number) =>
  holdSign(new Intl.NumberFormat(LOCALE_META[lang].tag, { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol", minimumFractionDigits: amount ? 2 : 0 }).format(amount));
const pct = (lang: Locale, n: number) => new Intl.NumberFormat(LOCALE_META[lang].tag, { style: "percent" }).format(n / 100);

/** m("choose", { tier }): a word with its {places} filled. */
export function membershipWords(lang: Locale) {
  const all: Record<string, string> = { offPlus: pct(lang, MEMBERSHIPS.plus.discount), offPremium: pct(lang, MEMBERSHIPS.premium.discount) };
  return (key: MembershipKey, vars: Record<string, string> = {}) =>
    MEMBERSHIP_WORDS[lang][key].replace(/\{(\w+)\}/g, (whole, k: string) => vars[k] ?? all[k] ?? whole);
}
