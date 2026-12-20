// The legal pages: their texts are Markdown in src/content/legal/{lang}/{page}.md (English is the source; a language
// without its own file shows the English text, marked as such and kept out of search). In the texts, {site}, {domain},
// {hello} and {legal} stand for the brand and its addresses (src/config/site.ts), and {privacy}, {terms},
// {disclaimer}, {refunds} and {delivery} for the other legal pages in the same language, so a rename touches only the config.
import type { MarkdownInstance } from "astro";
import { DEFAULT_LOCALE, type Locale } from "../i18n/locales";
import { localeUrl } from "../i18n/url";
import type { UiKey } from "../i18n/ui";
import { SITE } from "../config/site";

export const LEGAL_PAGES = ["privacy", "terms", "disclaimer", "refunds", "delivery"] as const;
export type LegalPage = (typeof LEGAL_PAGES)[number];

export const legalLabel = (page: LegalPage) => `legal.${page}` as UiKey;

interface Frontmatter { title: string; description: string; updated: string }

const files = import.meta.glob<MarkdownInstance<Frontmatter>>("../content/legal/*/*.md", { eager: true });

const fill = (text: string, lang: Locale) => {
  const values: Record<string, string> = {
    site: SITE.name,
    domain: new URL(import.meta.env.SITE ?? "https://wizyclub.com").host,
    hello: SITE.email.hello,
    legal: SITE.email.legal,
    ...Object.fromEntries(LEGAL_PAGES.map((p) => [p, localeUrl(lang, p)])),
  };
  return text.replace(/\{(\w+)\}/g, (all, k: string) => values[k] ?? all);
};

/** A legal page in `lang` (or in English, with `translated: false`), with its placeholders filled. */
export async function legalDoc(page: LegalPage, lang: Locale) {
  const own = files[`../content/legal/${lang}/${page}.md`];
  const file = own ?? files[`../content/legal/${DEFAULT_LOCALE}/${page}.md`];
  if (!file) throw new Error(`Missing legal text: src/content/legal/${DEFAULT_LOCALE}/${page}.md`);
  const { title, description, updated } = file.frontmatter;
  return {
    translated: Boolean(own) || lang === DEFAULT_LOCALE,
    title: fill(title, lang),
    description: fill(description, lang),
    updated: new Date(updated),
    html: fill(await file.compiledContent(), lang),
  };
}

/**
 * Which text of a legal page a visitor accepts: "terms/tr/2026-12-18" (the page, the language whose text is shown,
 * its last update). Kept with each acceptance (the members API's consents), so it stays clear what was agreed to.
 */
export function legalVersion(page: LegalPage, lang: Locale) {
  const own = files[`../content/legal/${lang}/${page}.md`];
  const file = own ?? files[`../content/legal/${DEFAULT_LOCALE}/${page}.md`];
  const day = new Date(file!.frontmatter.updated).toISOString().slice(0, 10);
  return `${page}/${own ? lang : DEFAULT_LOCALE}/${day}`;
}
/** The texts accepted together, e.g. at checkout: "terms/tr/2026-12-18 refunds/tr/2026-12-18 delivery/tr/2026-12-20". */
export const legalVersions = (pages: LegalPage[], lang: Locale) => pages.map((p) => legalVersion(p, lang)).join(" ");

/** The languages a legal page really exists in (its own text), for hreflang. */
export const legalLangs = (page: LegalPage) =>
  Object.keys(files).filter((f) => f.endsWith(`/${page}.md`)).map((f) => f.split("/").at(-2) as Locale);
