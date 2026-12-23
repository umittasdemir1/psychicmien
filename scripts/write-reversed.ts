/**
 * Writes once what the free draw says when a Major Arcana card comes reversed (2026-12-23, #51): three keywords and a
 * short meaning per card, in every site language, to src/data/tarot-reversed.json. A language already there is kept.
 *   node --env-file=.env.local --experimental-strip-types scripts/write-reversed.ts
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { LOCALES } from "../src/i18n/locales.ts";
import { TAROT_SLUGS } from "../src/lib/guides-source.ts";

type Card = { keys: string[]; meaning: string };
const FILE = new URL("../src/data/tarot-reversed.json", import.meta.url);
const LANGUAGE = { en: "English", es: "Spanish (tú, neutral)", tr: "Turkish (sen)", ar: "Modern Standard Arabic (wording that suits any gender where you can)", ru: "Russian (вы, no gendered past forms for the reader)" };
const slugs = TAROT_SLUGS.slice(0, 22);
const out: Record<string, Record<string, Card>> = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {};

const ask = async (input: string): Promise<Record<string, Card>> => {
  const res = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.OPENAI_API_KEY!.trim()}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL!.trim(), store: false, text: { format: { type: "json_object" } }, input,
      instructions: "You write for WizyClub, a site of personal tarot readings. Warm, clear, grounded, plain words, no clichés. A reversed card is a gentle nudge, never a threat: no promises, no death, illness or disaster. Answer with a JSON object only.",
    }),
    signal: AbortSignal.timeout(600_000),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}`);
  const data = await res.json() as { usage?: object; output: { type: string; content?: { type: string; text: string }[] }[] };
  console.log(JSON.stringify(data.usage));
  return JSON.parse(data.output.filter((o) => o.type === "message").flatMap((o) => o.content ?? []).map((c) => c.text).join(""));
};
const check = (r: Record<string, Card>) => slugs.every((s) => r[s]?.keys.length === 3 && r[s]!.meaning.length > 30);

const write = async (lang: keyof typeof LANGUAGE) => {
  if (out[lang]) return;
  const guide = JSON.parse(readFileSync(new URL(`../src/data/guides/${lang}.json`, import.meta.url), "utf8"));
  const source = Object.fromEntries(slugs.map((s) => [s, (guide.tarotA[s] ?? guide.tarotB[s]).reversed]));
  const r = await ask(`In ${LANGUAGE[lang]}, as a native writer: for each tarot card below, what a free three-card draw says when the card comes REVERSED. It must agree with our own longer text, given here, but not copy its sentences.
Shape: { "<slug>": { "keys": [3 keywords, 1-2 short words each, lower case, at most 14 characters each], "meaning": "two short sentences to the reader, 14-20 words together, that fit any question; do not name the card or say 'reversed'" } }. Exactly these 22 keys, openings all different.
${lang === "en" ? "" : `Keep the sense of the English version: ${JSON.stringify(out.en)}`}
Our longer texts: ${JSON.stringify(source)}
Answer with the JSON object.`);
  if (!check(r)) throw new Error(`${lang}: wrong shape`);
  out[lang] = Object.fromEntries(slugs.map((s) => [s, r[s]!]));
  writeFileSync(FILE, `${JSON.stringify(out, null, 1)}\n`);
};
await write("en");
await Promise.all(LOCALES.filter((l) => l !== "en").map(write));
