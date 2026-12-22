/**
 * Writes the site's guide content once (2026-12-22; run again only to rewrite it): the 22 tarot card meanings, the
 * 12 zodiac sign profiles, the Turkish coffee reading guide with its symbol dictionary, the "which reading suits you"
 * quiz and the words of those pages, in every site language, to src/data/guides/{lang}.json. The files are committed
 * and edited by hand afterwards when needed; the build only reads them.
 *
 * English is written first (OpenAI, in parts), then each part is translated into es, tr, ar and ru with the same keys.
 * A part already in a file is kept: delete a part (or the file) to write it again. Run:
 *   node --experimental-strip-types scripts/write-guides.ts [--only=en|es|tr|ar|ru]
 * Env: OPENAI_API_KEY, OPENAI_MODEL, optional OPENAI_EFFORT.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { LOCALES, type Locale } from "../src/i18n/locales.ts";
import { SIGN_NAMES, SIGN_SLUGS } from "../src/lib/zodiac.ts";
import { GUIDE_UI_EN, QUIZ_EN, TAROT_EN, TAROT_SLUGS } from "../src/lib/guides-source.ts";

const DIR = new URL("../src/data/guides/", import.meta.url);
const LANGUAGE: Record<Locale, string> = { en: "English", es: "Spanish", tr: "Turkish", ar: "Arabic", ru: "Russian" };
type Json = Record<string, unknown>;

const RULES = `You write for WizyClub, a website of personal tarot, psychic and Turkish coffee readings by a reader called Mien.
Voice: warm, clear and grounded, like a thoughtful reader explaining to one person. Plain words; no clichés ("the stars align", "the universe has a plan"); no fake mysticism.
Never promise outcomes, never predict death, illness, accidents or disasters; no medical, legal or financial advice. Readings are for reflection and entertainment.
Never mention any marketplace or other website. Do not invent statistics or history you are not sure of.
Answer with a JSON object only, exactly in the shape asked.`;

async function ask(instructions: string, input: string): Promise<Json> {
  const key = process.env.OPENAI_API_KEY?.trim();
  const model = process.env.OPENAI_MODEL?.trim();
  if (!key || !model) throw new Error("OPENAI_API_KEY and OPENAI_MODEL must be set");
  const effort = process.env.OPENAI_EFFORT?.trim();
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
        body: JSON.stringify({ model, instructions, input: `${input}\n\nAnswer with the JSON object.`, text: { format: { type: "json_object" } }, ...(effort ? { reasoning: { effort } } : {}), store: false }),
        signal: AbortSignal.timeout(900_000),
      });
      if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text().catch(() => "")).replace(/sk-[A-Za-z0-9_-]+/g, "sk-…").slice(0, 300)}`);
      const data = (await res.json()) as { output?: { type?: string; content?: { type?: string; text?: string }[] }[] };
      const text = (data.output ?? []).filter((o) => o.type === "message").flatMap((o) => o.content ?? []).filter((c) => c.type === "output_text").map((c) => c.text ?? "").join("");
      return JSON.parse(text) as Json;
    } catch (e) {
      if (attempt >= 3) throw e;
      console.error(`retry ${attempt}:`, e instanceof Error ? e.message : e);
    }
  }
}

/** The same keys, arrays of the same length and only strings at the leaves, or the reason it is not. */
function sameShape(a: unknown, b: unknown, at = ""): string | null {
  if (typeof a === "string") return typeof b === "string" && b.trim() ? null : `${at}: not a string`;
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || b.length !== a.length) return `${at}: array length`;
    for (let i = 0; i < a.length; i++) { const r = sameShape(a[i], b[i], `${at}[${i}]`); if (r) return r; }
    return null;
  }
  if (a && typeof a === "object") {
    if (!b || typeof b !== "object" || Array.isArray(b)) return `${at}: not an object`;
    for (const k of Object.keys(a)) { const r = sameShape((a as Json)[k], (b as Json)[k], `${at}.${k}`); if (r) return r; }
    return null;
  }
  return null;
}

// ---------------------------------------------------------------- the English parts

const cards = (from: number, to: number) =>
  TAROT_EN.map(([name, keys], n) => ({ n, name, keys })).filter((c) => c.n >= from && c.n <= to).map((c) => `"${TAROT_SLUGS[c.n]}" (${c.n}, ${c.name}; keywords: ${c.keys})`).join("\n");

const TAROT_SHAPE = `{ "<slug>": { "summary": "one sentence, 15-25 words", "upright": "the card upright, 110-150 words, two short paragraphs separated by \\n\\n", "reversed": "the card reversed, 80-110 words", "love": "in love and relationships, upright and reversed, 60-90 words", "career": "in work and money, 60-90 words", "advice": "the card's advice in 1-2 sentences, said to the reader as 'you'" } }`;

const PARTS: Record<string, () => Promise<Json>> = {
  tarotA: () => ask(RULES, `Write the meanings of these Major Arcana tarot cards for a card-meaning page (Rider-Waite tradition, in our own words). Describe what the card shows only in general terms. Use exactly these keys (the slugs):\n${cards(0, 10)}\nShape: ${TAROT_SHAPE}`),
  tarotB: () => ask(RULES, `Write the meanings of these Major Arcana tarot cards for a card-meaning page (Rider-Waite tradition, in our own words). Describe what the card shows only in general terms. Use exactly these keys (the slugs):\n${cards(11, 21)}\nShape: ${TAROT_SHAPE}`),
  zodiac: () => ask(RULES, `Write a lasting profile of each zodiac sign for its page (the page also shows a daily horoscope; this part does not change). Keys: ${SIGN_SLUGS.map((s) => `"${s}" (${SIGN_NAMES.en[s]})`).join(", ")}.
Shape: { "<sign>": { "overview": "the sign's character, 110-140 words, two short paragraphs separated by \\n\\n", "strengths": ["4 strengths, 2-4 words each"], "challenges": ["3 challenges, 2-4 words each"], "love": "the sign in love and what it needs from a partner, 60-90 words", "work": "the sign at work, 50-80 words" } }
Talk about tendencies ("often", "tends to"), never certainties.`),
  coffee: () => ask(RULES, `Write a guide to Turkish coffee cup reading (tasseography, "kahve falı") for a guide page, and a dictionary of 60 common symbols seen in the cup.
Shape: {
 "intro": "what Turkish coffee reading is and where it comes from, 90-120 words, two short paragraphs separated by \\n\\n",
 "prepare": [ { "title": "2-5 words", "text": "40-70 words" } ]  (5 steps: making the coffee in a cezve, drinking it and making a wish, turning the cup over onto the saucer, letting it cool, opening the cup),
 "read": [ { "title": "2-6 words", "text": "40-70 words" } ]  (5 parts: the handle side and the person, the rim and the near future, the bottom and the past or the distant future, the saucer and wishes, reading shapes and how clear they are),
 "tips": ["4 tips, one sentence each"],
 "symbols": [ { "id": "english_snake_case", "name": "the symbol, 1-3 words", "meaning": "what it is traditionally read as, 20-35 words" } ]  (exactly 60 symbols, the ones readers meet most: animals, objects, shapes, letters and numbers as a group, roads, etc.; sorted alphabetically by name)
}`),
  ui: async () => ({ ...GUIDE_UI_EN, quiz: QUIZ_EN }),
};

// ---------------------------------------------------------------- translation

const TRANSLATE = (lang: Locale) => `${RULES}
Translate the JSON you are given from English into ${LANGUAGE[lang]}, as a native writer of ${LANGUAGE[lang]} would write it for this site: natural, warm and clear, not word for word.
Keep every key, every "id" value, every array length and the JSON structure exactly; translate only the string values. Keep {placeholders} like {sign} or {card} unchanged.
${lang === "tr" ? "Turkish: address the reader as 'sen'. Turkish coffee reading is 'kahve falı'; use the words Turkish readers use (fincan, telve, tabak, kulp, niyet)." : ""}${lang === "ar" ? "Arabic: Modern Standard Arabic, addressing the reader in a way that suits any gender where you can." : ""}${lang === "ru" ? "Russian: address the reader as 'вы', and avoid gendered past-tense forms for the reader where you can." : ""}${lang === "es" ? "Spanish: neutral Spanish for Spain and Latin America, address the reader as 'tú'." : ""}
Tarot card names: use the names readers of ${LANGUAGE[lang]} know. Zodiac sign names likewise.`;

const read = (lang: Locale): Json => (existsSync(new URL(`${lang}.json`, DIR)) ? (JSON.parse(readFileSync(new URL(`${lang}.json`, DIR), "utf8")) as Json) : {});
const write = (lang: Locale, data: Json) => writeFileSync(new URL(`${lang}.json`, DIR), `${JSON.stringify(data, null, 1)}\n`);

async function pool<T>(jobs: (() => Promise<T>)[], n: number) {
  const out: T[] = [];
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) { const j = i++; out[j] = await jobs[j]!(); } }));
  return out;
}

async function main() {
  mkdirSync(DIR, { recursive: true });
  const only = process.argv.find((a) => a.startsWith("--only="))?.split("=")[1] as Locale | undefined;
  const en = read("en");
  // English parts, in parallel; each is saved as soon as it is written
  await Promise.all(Object.keys(PARTS).filter((p) => p === "ui" || !en[p]).map(async (p) => {
    const t0 = Date.now();
    en[p] = await PARTS[p]!();
    write("en", en);
    console.log(`en ${p} ${Math.round((Date.now() - t0) / 1000)} s`);
  }));
  const shapeErr = (p: string, v: Json) => (p === "tarotA" || p === "tarotB" ? Object.keys(v).length === 11 : p === "zodiac" ? Object.keys(v).length === 12 : p === "coffee" ? Array.isArray(v.symbols) && v.symbols.length >= 50 : true);
  for (const p of Object.keys(PARTS)) if (!shapeErr(p, en[p] as Json)) throw new Error(`en ${p}: wrong size`);

  const langs = LOCALES.filter((l) => l !== "en" && (!only || only === l));
  const files = Object.fromEntries(langs.map((l) => [l, read(l)])) as Record<Locale, Json>;
  const jobs = langs.flatMap((lang) =>
    Object.keys(PARTS)
      .filter((p) => !files[lang][p] || sameShape(en[p], files[lang][p]) || (p === "ui" && JSON.stringify(Object.keys(en.ui as Json)) !== JSON.stringify(Object.keys(files[lang].ui as Json))))
      .map((p) => async () => {
        const t0 = Date.now();
        for (let k = 1; k <= 3; k++) {
          const out = await ask(TRANSLATE(lang), JSON.stringify(en[p]));
          const bad = sameShape(en[p], out);
          if (!bad) { files[lang][p] = out; write(lang, files[lang]); console.log(`${lang} ${p} ${Math.round((Date.now() - t0) / 1000)} s`); return; }
          console.error(`${lang} ${p}: ${bad}, again`);
        }
        console.error(`${lang} ${p}: FAILED`);
      }),
  );
  await pool(jobs, 8);
}

main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
