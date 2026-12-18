// The home page's "Meet Mien" text: Markdown in src/content/about/{lang}.md, written by Mien in Turkish (tr.md is the
// original, the others are translations). {site} stands for the brand (src/config/site.ts). A language without its
// own file falls back to English.
import type { MarkdownInstance } from "astro";
import { DEFAULT_LOCALE, type Locale } from "../i18n/locales";
import { SITE } from "../config/site";

interface Frontmatter { closing: string; role: string }

const files = import.meta.glob<MarkdownInstance<Frontmatter>>("../content/about/*.md", { eager: true });
const fill = (text: string) => text.replace(/\{site\}/g, SITE.name);

export async function aboutText(lang: Locale) {
  const file = files[`../content/about/${lang}.md`] ?? files[`../content/about/${DEFAULT_LOCALE}.md`];
  if (!file) throw new Error(`Missing src/content/about/${DEFAULT_LOCALE}.md`);
  return { html: fill(await file.compiledContent()), closing: fill(file.frontmatter.closing), role: fill(file.frontmatter.role) };
}
