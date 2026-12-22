/**
 * Alphabetical order and first letters in a page's language, for the dictionaries (coffee cup symbols, dreams).
 * In Arabic the article "ال" and the hamza forms are not what a reader looks a word up by, so they are left out of the
 * order and the letter.
 */
import { LOCALE_META, type Locale } from "../i18n/locales";

export function alphabet(lang: Locale) {
  const tag = LOCALE_META[lang].tag;
  const keyOf = (name: string) => (lang === "ar" ? name.replace(/^ال/, "").replace(/^[أإآ]/, "ا") : name);
  // Spanish files Á, É, Í, Ó, Ú under the plain vowel (Ñ stays a letter), Russian Ё under Е; Turkish Ç, Ö, Ş, Ü, I, İ
  // are letters of their own.
  const fold = (l: string) => (lang === "es" ? (({ Á: "A", É: "E", Í: "I", Ó: "O", Ú: "U", Ü: "U" }) as Record<string, string>)[l] ?? l : lang === "ru" && l === "Ё" ? "Е" : l);
  const letterOf = (name: string) => fold(keyOf(name).charAt(0).toLocaleUpperCase(tag));
  const compare = (a: string, b: string) => keyOf(a).localeCompare(keyOf(b), tag);
  /** A letter as it stands in an address: lower case in the language (Turkish I → ı, İ → i). */
  const slugOf = (letter: string) => letter.toLocaleLowerCase(tag);
  return { tag, keyOf, letterOf, compare, slugOf };
}
