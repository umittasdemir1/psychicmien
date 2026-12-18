// The site's pages and reading types, as the header, the menu and the footer list them.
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
import ZodiacCancer from "@lucide/astro/icons/zodiac-cancer";
import Regex from "@lucide/astro/icons/regex";
import Hearts from "../components/Hearts.astro";
import type { Locale } from "../i18n/locales";
import { localeUrl } from "../i18n/url";
import { useT, type UiKey } from "../i18n/ui";
import { readingCategories, type Category } from "./etsy";

type Icon = typeof Heart | typeof Hearts;
export interface NavLink { href: string; label: string; icon: Icon }

const TYPE_ICONS: Record<Category, Icon> = {
  love: Hearts, soulmate: InfinityIcon, career: HandCoins, tarot: PlayingCardsFan, blind: EyeClosed, psychic: Bubbles, yesno: ChevronsDownUpOffset,
  timing: Hourglass, dream: MoonStar, akashic: BookOpenText, coffee: Regex,
};

export function siteNav(lang: Locale) {
  const t = useT(lang);
  const readingsHref = localeUrl(lang, "readings");
  // (no Home: the logo goes home)
  const pages: NavLink[] = [
    { href: readingsHref, label: t("nav.readings"), icon: LayoutTemplate },
    { href: localeUrl(lang, "horoscope"), label: t("nav.horoscope"), icon: ZodiacCancer },
  ];
  // Reading types open their own pages (/readings/love/).
  const readingTypes: NavLink[] = readingCategories.map((c) => ({ href: localeUrl(lang, `readings/${c}`), label: t(`filter.${c}` as UiKey), icon: TYPE_ICONS[c] }));
  return { readingsHref, pages, readingTypes };
}

/** Whether a link points at the page shown (`here`: its path without the trailing slash). The home link is only
 * current on the home page; section links also on their sub-pages. */
export function isCurrent(lang: Locale, here: string, href: string) {
  const h = href.replace(/\/$/, "");
  return h === localeUrl(lang).replace(/\/$/, "") ? here === h : here === h || here.startsWith(`${h}/`);
}
