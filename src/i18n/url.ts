import { getRelativeLocaleUrl } from "astro:i18n";
import type { Locale } from "./locales";

/** Site-relative URL of `path` (no leading slash, "" for the home page) in `lang`. */
export const localeUrl = (lang: Locale, path = "") => getRelativeLocaleUrl(lang, path);
