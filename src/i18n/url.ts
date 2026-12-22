import { getRelativeLocaleUrl } from "astro:i18n";
import type { Locale } from "./locales";

/** Site-relative URL of `path` (no leading slash, "" for the home page) in `lang`. */
export const localeUrl = (lang: Locale, path = "") => getRelativeLocaleUrl(lang, path);

/** The last part of a reading's page address: its slug and code, "love-tarot-reading-110008". */
export const readingPath = (r: { id: number; slug: string }) => `${r.slug}-${r.id}`;

/** A reading's own page on this site: /{lang}/readings/{slug}-{code}/. Cards, reviews, search and saved lists link here. */
export const readingUrl = (lang: Locale, r: { id: number; slug: string }) => localeUrl(lang, `readings/${readingPath(r)}`);
