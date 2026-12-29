// The site's three menus (Readings, Astrology, Explore) with the links under each, as the header, the menu and the footer list them.
import CalendarDays from "@lucide/astro/icons/calendar-days";
import Gift from "@lucide/astro/icons/gift";
import HeartHandshake from "@lucide/astro/icons/heart-handshake";
import Star from "@lucide/astro/icons/star";
import Sunrise from "@lucide/astro/icons/sunrise";
import HandCoins from "@lucide/astro/icons/hand-coins";
import EyeClosed from "@lucide/astro/icons/eye-closed";
import InfinityIcon from "@lucide/astro/icons/infinity";
import Hourglass from "@lucide/astro/icons/hourglass";
import MoonStar from "@lucide/astro/icons/moon-star";
import BookOpenText from "@lucide/astro/icons/book-open-text";
import Bubbles from "@lucide/astro/icons/bubbles";
import Heart from "@lucide/astro/icons/heart";
import ChevronsDownUpOffset from "@lucide/astro/icons/chevrons-down-up-offset";
import LayoutTemplate from "@lucide/astro/icons/layout-template";
import PlayingCardsFan from "@lucide/astro/icons/playing-cards-fan";
import ZodiacAries from "@lucide/astro/icons/zodiac-aries";
import ZodiacTaurus from "@lucide/astro/icons/zodiac-taurus";
import ZodiacGemini from "@lucide/astro/icons/zodiac-gemini";
import ZodiacCancer from "@lucide/astro/icons/zodiac-cancer";
import ZodiacLeo from "@lucide/astro/icons/zodiac-leo";
import ZodiacVirgo from "@lucide/astro/icons/zodiac-virgo";
import ZodiacLibra from "@lucide/astro/icons/zodiac-libra";
import ZodiacScorpio from "@lucide/astro/icons/zodiac-scorpio";
import ZodiacSagittarius from "@lucide/astro/icons/zodiac-sagittarius";
import ZodiacCapricorn from "@lucide/astro/icons/zodiac-capricorn";
import ZodiacAquarius from "@lucide/astro/icons/zodiac-aquarius";
import ZodiacPisces from "@lucide/astro/icons/zodiac-pisces";
import LayoutGridPlus from "@lucide/astro/icons/layout-grid-plus";
import Orbit from "@lucide/astro/icons/orbit";
import Regex from "@lucide/astro/icons/regex";
import SwatchBook from "@lucide/astro/icons/swatch-book";
import Coffee from "@lucide/astro/icons/coffee";
import ListChecks from "@lucide/astro/icons/list-checks";
import { guide } from "./guides";
import { signGuides } from "./sign-guides";
import { SIGN_PAGES } from "./sign-guides-source";
import Hearts from "../components/Hearts.astro";
import type { Locale } from "../i18n/locales";
import { localeUrl } from "../i18n/url";
import { useT, type UiKey } from "../i18n/ui";
import { readingCategories, type Category } from "./shop";
import { SIGN_NAMES, SIGN_SLUGS, type SignSlug } from "./zodiac";

type Icon = typeof Heart | typeof Hearts;
export interface NavLink { href: string; label: string; icon: Icon }
/** A word of the menu with its list under a chevron. `href`: its own page, also the list's last row (`all`, if named); Explore has none.
 * `more`: a list folded under a row of its own at the foot (Astrology's twelve signs, opened by a tap: user's choice, 2026-12-29). */
export interface NavGroup { id: string; label: string; icon: Icon; links: NavLink[]; href?: string; all?: string; more?: { id: string; label: string; icon: Icon; links: NavLink[] } }

const TYPE_ICONS: Record<Category, Icon> = {
  love: Hearts, soulmate: InfinityIcon, career: HandCoins, tarot: PlayingCardsFan, blind: EyeClosed, psychic: Bubbles, yesno: ChevronsDownUpOffset,
  timing: Hourglass, dream: MoonStar, akashic: BookOpenText, coffee: Regex,
};

const SIGN_ICONS: Record<SignSlug, Icon> = {
  aries: ZodiacAries, taurus: ZodiacTaurus, gemini: ZodiacGemini, cancer: ZodiacCancer, leo: ZodiacLeo, virgo: ZodiacVirgo,
  libra: ZodiacLibra, scorpio: ZodiacScorpio, sagittarius: ZodiacSagittarius, capricorn: ZodiacCapricorn, aquarius: ZodiacAquarius, pisces: ZodiacPisces,
};

export function siteNav(lang: Locale) {
  const t = useT(lang);
  // Reading types open their own pages (/readings/love/).
  const readingTypes: NavLink[] = readingCategories.map((c) => ({ href: localeUrl(lang, `readings/${c}`), label: t(`filter.${c}` as UiKey), icon: TYPE_ICONS[c] }));
  const signs: NavLink[] = SIGN_SLUGS.map((x) => ({ href: localeUrl(lang, `horoscope/${x}`), label: SIGN_NAMES[lang][x], icon: SIGN_ICONS[x] }));
  const a = signGuides(lang).ui;
  const astrology: NavLink[] = [
    { href: localeUrl(lang, "horoscope"), label: a.tabDaily, icon: CalendarDays },
    { href: localeUrl(lang, SIGN_PAGES.rising), label: a.tabRising, icon: Sunrise },
    { href: localeUrl(lang, SIGN_PAGES.match), label: a.tabMatch, icon: HeartHandshake },
    { href: localeUrl(lang, SIGN_PAGES.gifts), label: a.tabGifts, icon: Gift },
  ];
  // Explore: tarot card meanings, Turkish coffee reading, dream meanings, the "which reading" quiz, each named by the
  // question it answers (ask.*, user's choice 2026-12-22; the pages keep the titles people search for).
  const g = guide(lang).ui;
  const guides: NavLink[] = [
    { href: localeUrl(lang, "tarot-cards"), label: t("ask.cards"), icon: SwatchBook },
    { href: localeUrl(lang, "coffee-reading"), label: t("ask.coffee"), icon: Coffee },
    { href: localeUrl(lang, "dream-meanings"), label: t("ask.dream"), icon: MoonStar },
    { href: localeUrl(lang, "which-reading"), label: g.quizTitle, icon: ListChecks },
  ];
  // (no Home: the logo goes home)
  const groups: NavGroup[] = [
    { id: "readings", label: t("nav.readings"), icon: LayoutTemplate, links: readingTypes, href: localeUrl(lang, "readings"), all: t("nav.allTypes") },
    { id: "astrology", label: t("nav.astrology"), icon: Orbit, links: astrology, href: localeUrl(lang, "horoscope"), more: { id: "signs", label: t("nav.signs"), icon: Star, links: signs } },
    { id: "explore", label: t("nav.explore"), icon: LayoutGridPlus, links: guides },
  ];
  return { groups, readingsHref: groups[0].href! };
}

/** Whether a link points at the page shown (`here`: its path without the trailing slash). The home link is only
 * current on the home page; section links also on their sub-pages. */
export function isCurrent(lang: Locale, here: string, href: string) {
  const h = href.replace(/\/$/, "");
  return h === localeUrl(lang).replace(/\/$/, "") ? here === h : here === h || here.startsWith(`${h}/`);
}
