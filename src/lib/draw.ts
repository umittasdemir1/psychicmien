// What the free draw says (src/data/draw/{lang}.json, written by scripts/write-draw.ts): every Major Arcana card, upright
// and reversed, with a text of its own for each place it can fall in. The browser fetches it once a reading is chosen.
import type { Locale } from "../i18n/locales";
import { localeUrl } from "../i18n/url";
import { TAROT_SLUGS } from "./guides-source";
import { hashedUrl } from "./hashed";

export type Place = "past" | "present" | "future" | "answer" | "you" | "them" | "bond" | "situation" | "obstacle" | "advice";
export type DrawSide = { keys: string[] } & Record<Place, string>;
const files = import.meta.glob<Record<string, { up: DrawSide; rev: DrawSide }>>("../data/draw/*.json", { eager: true, import: "default" });

/** A Major Arcana card (0-21) as the draw reads it. */
export const drawCard = (n: number, lang: Locale) => files[`../data/draw/${lang}.json`]![TAROT_SLUGS[n]!]!;

/** /data/draw-{lang}.json: by card number, the texts of both sides and the address of the card's own page. */
// The answer (Yes, No, Not clear yet) stands above the text on its own, so the text goes without its opening word.
const bare = (s: DrawSide): DrawSide => ({ ...s, answer: s.answer.replace(/^[^.!]{1,30}[.!]\s*/u, "") });
export const drawJson = (lang: Locale) => JSON.stringify(Object.fromEntries(Array.from({ length: 22 }, (_, n) => {
  const { up, rev } = drawCard(n, lang);
  return [n, { up: bare(up), rev: bare(rev), url: localeUrl(lang, `tarot-cards/${TAROT_SLUGS[n]}`) }];
})));
export const drawUrl = (lang: Locale) => hashedUrl(`/data/draw-${lang}.json`, drawJson(lang));
