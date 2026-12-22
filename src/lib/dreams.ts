/**
 * The dream dictionary (written once by scripts/write-dreams.ts into src/data/dreams/, edited by hand since): every
 * dream with its short meaning, in the page's language, in that language's alphabetical order and grouped by first
 * letter; the most searched dreams also have a page of their own. A dream missing in a language falls back to English.
 */
import type { Locale } from "../i18n/locales";
import { DREAM_UI_EN, type DreamUi } from "./dreams-source";
import { alphabet } from "./alpha";
import listJson from "../data/dreams/list.json";

const list = listJson as { made: string; updated?: string; symbols: { id: string; en: string }[]; featured: string[]; related?: Record<string, string[]> };

export interface DreamEntry { name: string; meaning: string }
export interface DreamPage { title: string; lead: string; intro: string; cases: { title: string; text: string }[]; questions: string[] }
interface File { ui?: Partial<DreamUi>; entries?: Record<string, DreamEntry>; pages?: Record<string, DreamPage> }
export interface Dream extends DreamEntry { id: string; letter: string; page: boolean }

const files = import.meta.glob<File>("../data/dreams/[a-z][a-z].json", { eager: true, import: "default" });
const fileOf = (lang: Locale): File => files[`../data/dreams/${lang}.json`] ?? {};
const cache = new Map<Locale, ReturnType<typeof build>>();

function build(lang: Locale) {
  const f = fileOf(lang);
  const en = fileOf("en");
  const a = alphabet(lang);
  const featured = list.featured.filter((id) => (f.pages?.[id] ?? en.pages?.[id]) !== undefined);
  const withPage = new Set(featured);
  const dreams: Dream[] = list.symbols
    .map((s) => ({ id: s.id, ...(f.entries?.[s.id] ?? en.entries?.[s.id]) }))
    .filter((d): d is Omit<Dream, "letter" | "page"> => !!d.name && !!d.meaning)
    .map((d) => ({ ...d, letter: a.letterOf(d.name), page: withPage.has(d.id) }))
    .sort((x, y) => a.compare(x.name, y.name));
  const letters: { letter: string; slug: string; dreams: Dream[] }[] = [];
  for (const d of dreams) {
    const group = letters.find((l) => l.letter === d.letter);
    if (group) group.dreams.push(d);
    else letters.push({ letter: d.letter, slug: a.slugOf(d.letter), dreams: [d] });
  }
  const byId = new Map(dreams.map((d) => [d.id, d]));
  return {
    ui: { ...DREAM_UI_EN, ...(en.ui ?? {}), ...(f.ui ?? {}) } as DreamUi,
    dreams,
    letters,
    /** The dreams with a page of their own, the most searched first. */
    featured: featured.map((id) => byId.get(id)).filter((d): d is Dream => !!d),
    dream: (id: string) => byId.get(id),
    page: (id: string): DreamPage | undefined => f.pages?.[id] ?? en.pages?.[id],
    letterOf: (id: string) => letters.find((l) => l.dreams.some((d) => d.id === id)),
    /** The dreams closest to a dream in subject (chosen once, list.json → related), else the most searched. */
    related: (id: string) => {
      const near = (list.related?.[id] ?? []).map((x) => byId.get(x)).filter((d): d is Dream => !!d);
      return near.length ? near : featured.filter((x) => x !== id).slice(0, 10).map((x) => byId.get(x)!).filter(Boolean);
    },
    /** When the dream texts last changed (YYYY-MM-DD). */
    updated: list.updated ?? list.made,
    published: list.made,
  };
}

export const dreamBook = (lang: Locale) => cache.get(lang) ?? cache.set(lang, build(lang)).get(lang)!;
/** A dream's address: its own page, or its place on its letter's page. */
export const dreamHref = (book: ReturnType<typeof dreamBook>, d: Dream, base: string) =>
  d.page ? `${base}${d.id}/` : `${base}${book.letters.find((l) => l.letter === d.letter)!.slug}/#${d.id}`;
