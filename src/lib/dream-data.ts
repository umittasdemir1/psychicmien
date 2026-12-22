// /data/dreams-{lang}.json: every dream's name and address, for the dream dictionary's search box. Loaded only when a
// visitor types in it; the address carries a hash of the content, so the browser keeps it until it changes.
import type { Locale } from "../i18n/locales";
import { localeUrl } from "../i18n/url";
import { dreamBook, dreamHref } from "./dreams";
import { hashedUrl } from "./hashed";

const cache = new Map<Locale, string>();

export function dreamIndexJson(lang: Locale) {
  const hit = cache.get(lang);
  if (hit) return hit;
  const book = dreamBook(lang);
  const base = localeUrl(lang, "dream-meanings");
  const json = JSON.stringify(book.dreams.map((d) => [d.name, dreamHref(book, d, base)]));
  cache.set(lang, json);
  return json;
}

export const dreamIndexUrl = (lang: Locale) => hashedUrl(`/data/dreams-${lang}.json`, dreamIndexJson(lang));
