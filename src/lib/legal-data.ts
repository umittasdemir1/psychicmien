// The legal texts as one small JSON file per language (src/pages/data/legal-[lang].json.ts): each page's text with
// its version, the sentences beside the two boxes with theirs, and the words of an agreement shown as a document.
// The members API reads it at each acceptance and keeps the texts accepted (api/src/agreements.ts); the account's
// Agreements window takes the document's words from it, in the language the agreement was accepted in.
import { ACCOUNT_WORDS, type AccountKey } from "../i18n/account";
import type { Locale } from "../i18n/locales";
import { SITE } from "../config/site";
import { hashedUrl } from "./hashed";
import { LEGAL_PAGES, boxSentence, boxVersion, legalDoc, legalVersion } from "./legal";

const cache = new Map<Locale, string>();

export async function legalDataJson(lang: Locale) {
  const done = cache.get(lang);
  if (done) return done;
  const pages = Object.fromEntries(await Promise.all(LEGAL_PAGES.map(async (p) => {
    const d = await legalDoc(p, lang);
    return [p, { v: legalVersion(p, lang), title: d.title, html: d.html }];
  })));
  const boxes = Object.fromEntries((["checkout", "signup"] as const).map((b) => [b, { v: boxVersion(b, lang), text: boxSentence(b, lang) }]));
  const words = ACCOUNT_WORDS[lang];
  const doc = Object.fromEntries((Object.keys(words) as AccountKey[])
    .filter((k) => k.startsWith("doc") || k === "agreementOrder")
    .map((k) => [k, words[k].replaceAll("{brand}", SITE.name)]));
  const json = JSON.stringify({ lang, pages, boxes, doc });
  cache.set(lang, json);
  return json;
}

export const legalDataUrl = async (lang: Locale) => hashedUrl(`/data/legal-${lang}.json`, await legalDataJson(lang));
