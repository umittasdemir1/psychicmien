/**
 * The footer's popular links: the readings, the signs and the free pages visitors open most in a language
 * (src/data/popular.json, made from the site's own page views by scripts/sync-popular.ts). Lists too short for want of
 * visits are filled up: readings by the panel's order, signs from the sun's sign on, the free pages by DEFAULTS.
 */
import file from "../data/popular.json";
import { tarotName } from "../data/tarot";
import type { Locale } from "../i18n/locales";
import { localeUrl, readingUrl } from "../i18n/url";
import { useT } from "../i18n/ui";
import { dreamBook } from "./dreams";
import { TAROT_SLUGS, fill, guide } from "./guides";
import { featuredListings, listingById, listingText, popularListings, type Listing } from "./shop";
import { SIGN_DATES, SIGN_NAMES, SIGN_SLUGS, type SignSlug } from "./zodiac";

interface Link { href: string; label: string }
const lists = (file as { langs: Record<string, { readings: number[]; signs: string[]; explore: string[] }> }).langs;
const DEFAULTS = ["free-tarot", "dream-meanings", "tarot-cards", "coffee-reading", "which-reading"];

/** The sign the sun is in on a day (the build's: the site is built every day with the new horoscopes). */
export function sunSign(day = new Date()): SignSlug {
  const now = (day.getUTCMonth() + 1) * 100 + day.getUTCDate();
  return SIGN_SLUGS.find((s) => {
    const [[m1, d1], [m2, d2]] = SIGN_DATES[s];
    const from = m1 * 100 + d1, to = m2 * 100 + d2;
    return from <= to ? now >= from && now <= to : now >= from || now <= to;
  })!;
}

export function popularLinks(lang: Locale, n = 5) {
  const t = useT(lang);
  const own = lists[lang];

  const names = new Set<string>();
  const readings: Link[] = [...(own?.readings ?? []).map((id) => listingById(id)), ...featuredListings(popularListings.length)]
    .filter((l): l is Listing => !!l)
    .flatMap((l) => {
      const { name } = listingText(l, lang);
      return names.has(name) ? [] : (names.add(name), [{ href: readingUrl(lang, l), label: name }]);
    })
    .slice(0, n);

  // The sun's sign first: its season changes the list through the year; then the most read ones.
  const sun = sunSign(), at = SIGN_SLUGS.indexOf(sun);
  const round = [...SIGN_SLUGS.slice(at), ...SIGN_SLUGS.slice(0, at)];
  const signs: Link[] = [...new Set([sun, ...(own?.signs ?? []).filter((s): s is SignSlug => (SIGN_SLUGS as readonly string[]).includes(s)), ...round])]
    .slice(0, n)
    .map((s) => ({ href: localeUrl(lang, `horoscope/${s}`), label: t("footer.sign", { sign: SIGN_NAMES[lang][s] }) }));

  const g = guide(lang).ui, book = dreamBook(lang);
  const label = (page: string): string | undefined => {
    const [part, id] = page.split("/");
    if (!id) return { "free-tarot": t("ask.tarot"), "dream-meanings": t("ask.dream"), "tarot-cards": t("ask.cards"), "coffee-reading": t("ask.coffee"), "which-reading": g.quizTitle }[part!];
    if (page === "coffee-reading/symbols") return g.symbolsTitle;
    if (part === "dream-meanings") return book.dream(id)?.page ? book.page(id)?.title : undefined;
    if (part === "tarot-cards") {
      const n = (TAROT_SLUGS as readonly string[]).indexOf(id);
      return n < 0 ? undefined : fill(g.cardSeoTitle, { card: tarotName(n, lang) }).split(":")[0]; // "The Fool Tarot Card Meaning"
    }
  };
  const explore: Link[] = [...new Set([...(own?.explore ?? []), ...DEFAULTS, ...book.featured.map((d) => `dream-meanings/${d.id}`)])]
    .flatMap((page) => {
      const l = label(page);
      return l ? [{ href: localeUrl(lang, page), label: l }] : [];
    })
    .slice(0, n + 1); // one more: this list has no "all" row under it
  return { readings, signs, explore };
}
