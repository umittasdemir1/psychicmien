import { getRelativeLocaleUrl } from "astro:i18n";
import type { Locale } from "./locales";

/** Site-relative URL of `path` (no leading slash, "" for the home page) in `lang`. */
export const localeUrl = (lang: Locale, path = "") => getRelativeLocaleUrl(lang, path);

/** A reading's own page on this site: /{lang}/readings/{Etsy listing id}/. Cards, reviews, search and saved lists link
 * here; only the page's buy button goes on to Etsy. */
export const readingUrl = (lang: Locale, id: number) => localeUrl(lang, `readings/${id}`);
