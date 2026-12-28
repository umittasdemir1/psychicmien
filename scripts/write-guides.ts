/**
 * Writes the site's guide content once (2026-12-22; run again only to rewrite it): the 78 tarot card meanings (the 56
 * Minor Arcana added 2026-12-23, seven to a request, each with the scene of our own drawing), the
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
import { VOICE } from "./lib/voice.ts";
import { GUIDE_UI_EN, QUIZ_EN, SUITS, TAROT_EN, TAROT_SLUGS } from "../src/lib/guides-source.ts";

const DIR = new URL("../src/data/guides/", import.meta.url);
const LANGUAGE: Record<Locale, string> = { en: "English", es: "Spanish", tr: "Turkish", ar: "Arabic", ru: "Russian" };
type Json = Record<string, unknown>;

const RULES = `${VOICE}
Do not invent statistics or history you are not sure of.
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
        body: JSON.stringify({ model, instructions, input: `${input}\n\nAnswer with the JSON object.`, text: { format: { type: "json_object" } }, reasoning: { effort: effort || "low" }, store: false }),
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
  TAROT_EN.map(([name, keys], n) => ({ n, name, keys })).filter((c) => c.n >= from && c.n <= to).map((c) => `"${TAROT_SLUGS[c.n]}" (${c.n}, ${c.name}; keywords: ${c.keys}; ${CLASSIC.get(c.n)})`).join("\n");

const TAROT_SHAPE = `{ "<slug>": { "summary": "the card's verdict in one sentence, 12-22 words", "upright": "the card upright, 110-150 words, two paragraphs separated by \\n\\n: what it says and how that shows in life, the good and the bad of it", "reversed": "the card reversed, 80-110 words: what goes wrong or changes", "love": "in love, upright and then reversed, for couples and for single readers, 70-100 words", "career": "in work and money, upright and reversed, 60-90 words", "advice": "a clear thing to do or to stop doing, 1-2 sentences, said to the reader as 'you'" } }`;
// The classic meanings (docs/icerik/tarot-klasik-anlamlar.txt) set each card's weight.
const CLASSIC = new Map([...readFileSync(new URL("../docs/icerik/tarot-klasik-anlamlar.txt", import.meta.url), "utf8").matchAll(/^(\d+) \| (.*?) \| (.*)$/gm)].map((m) => [Number(m[1]), `classic upright: ${m[2]}; classic reversed: ${m[3]}`] as const));
const WEIGHT = "The classic meaning given sets the weight of each card; where today's common reading differs (the Star as hope, for example), follow today's. Describe people and life (partner, ex, family, money, job, decisions), not vague inner states, and no invented little anecdotes. Someone who knows tarot must be able to name the card from the text.";

// The Minor Arcana: what our own drawing of each card shows, from the instructions it was drawn from.
const ART = new Map([...readFileSync(new URL("../docs/cizim/tarot-kucuk-kartlar.txt", import.meta.url), "utf8").matchAll(/^--- (\d\d) · .*---\s+Card: ([^.]+)\. (.*?)\s*(?:Exactly [^.]*\.\s*)?Mood: (.*)$/gm)]
  .map((m) => [Number(m[1]), { name: m[2]!, scene: m[3]!.replace(/\s*Exactly [^.]*\./g, ""), mood: m[4]! }] as const));
const MINOR_SHAPE = TAROT_SHAPE.replace('{ "summary"', '{ "keys": ["3 keywords, 1-3 words each, lower case"], "summary"');
const minorParts = SUITS.flatMap((suit, s) => [0, 7].map((k) => {
  const from = 22 + s * 14 + k;
  const list = Array.from({ length: 7 }, (_, i) => from + i).map((n) => { const a = ART.get(n)!; return `"${TAROT_SLUGS[n]}" (${a.name}). ${CLASSIC.get(n)}. Our drawing: ${a.scene}`; }).join("\n");
  return [`tarot-${suit}-${k ? 2 : 1}`, () => ask(RULES, `Write the meanings of these Minor Arcana tarot cards for a card-meaning page (Rider-Waite tradition, in our own words). Each page shows our own drawing of the card: when you say what the card shows, it must match the drawing described here, in a few words, without colours or small details; not every card needs it. ${WEIGHT} Every card must read differently from the others: different openings, no repeated phrases. Use exactly these keys (the slugs):\n${list}\nShape: ${MINOR_SHAPE}`)] as const;
}));

/** The coffee cup dictionary: id and English name, kept as they are when the texts are written again. */
const SYMBOLS = [["anchor", "Anchor"], ["angel", "Angel"], ["apple", "Apple"], ["arrow", "Arrow"], ["baby", "Baby"], ["bell", "Bell"], ["bird", "Bird"], ["boat", "Boat"], ["book", "Book"], ["bridge", "Bridge"], ["butterfly", "Butterfly"], ["camel", "Camel"], ["candle", "Candle"], ["cat", "Cat"], ["circle", "Circle"], ["cloud", "Cloud"], ["clover", "Clover"], ["coin", "Coin"], ["cross", "Cross"], ["crown", "Crown"], ["cup", "Cup"], ["dog", "Dog"], ["door", "Door"], ["dove", "Dove"], ["eagle", "Eagle"], ["elephant", "Elephant"], ["eye", "Eye"], ["fish", "Fish"], ["flower", "Flower"], ["fox", "Fox"], ["frog", "Frog"], ["goat", "Goat"], ["hand", "Hand"], ["heart", "Heart"], ["horse", "Horse"], ["horseshoe", "Horseshoe"], ["house", "House"], ["key", "Key"], ["ladder", "Ladder"], ["letters_and_numbers", "Letters and Numbers"], ["lion", "Lion"], ["moon", "Moon"], ["mountain", "Mountain"], ["owl", "Owl"], ["peacock", "Peacock"], ["rabbit", "Rabbit"], ["ring", "Ring"], ["road", "Road"], ["rose", "Rose"], ["scissors", "Scissors"], ["ship", "Ship"], ["snake", "Snake"], ["spider", "Spider"], ["square", "Square"], ["star", "Star"], ["sun", "Sun"], ["tree", "Tree"], ["triangle", "Triangle"], ["umbrella", "Umbrella"], ["wings", "Wings"]] as const;

const PARTS: Record<string, () => Promise<Json>> = {
  ...Object.fromEntries(minorParts),
  tarotA: () => ask(RULES, `Write the meanings of these Major Arcana tarot cards for a card-meaning page (Rider-Waite tradition, in our own words). ${WEIGHT} Say what the card shows in a few words at most. Every card opens differently. Use exactly these keys (the slugs):\n${cards(0, 10)}\nShape: ${TAROT_SHAPE}`),
  tarotB: () => ask(RULES, `Write the meanings of these Major Arcana tarot cards for a card-meaning page (Rider-Waite tradition, in our own words). ${WEIGHT} Say what the card shows in a few words at most. Every card opens differently. Use exactly these keys (the slugs):\n${cards(11, 21)}\nShape: ${TAROT_SHAPE}`),
  zodiac: () => ask(RULES, `Write a lasting profile of each zodiac sign for its page (the page also shows a daily horoscope; this part does not change). Keys: ${SIGN_SLUGS.map((s) => `"${s}" (${SIGN_NAMES.en[s]})`).join(", ")}.
Shape: { "<sign>": { "overview": "the sign's character with its light and its dark side, 110-140 words, two short paragraphs separated by \\n\\n", "strengths": ["4 strengths, 2-4 words each"], "challenges": ["3 real faults, 2-4 words each"], "love": "the sign in love: how it loves, what drives a partner mad, what makes it leave or cheat or stay, 70-100 words", "work": "the sign at work and with money, strengths and faults, 60-90 words" } }
Use the traits astrology commonly gives each sign, said straight, the unflattering ones too (jealousy, stubbornness, vanity, coldness, unreliability), each sign unmistakable.`),
  coffee: () => ask(RULES, `Write a guide to Turkish coffee cup reading ("kahve falı") for a guide page, and its dictionary of symbols. Give the meanings the Turkish tradition commonly gives, as an old hand at it would tell them: definite, good or bad (snake: an enemy; dog: a loyal friend; fish: money and good fortune; bird: news; ring: marriage). Where place, clarity or a neighbouring shape changes the meaning, say how.
Shape: {
 "intro": "what Turkish coffee reading is and where it comes from, 90-120 words, two short paragraphs separated by \\n\\n",
 "prepare": [ { "title": "2-5 words", "text": "40-70 words" } ]  (5 steps: making the coffee in a cezve, drinking it and making a wish, turning the cup over onto the saucer, letting it cool, opening the cup),
 "read": [ { "title": "2-6 words", "text": "40-70 words" } ]  (5 parts: the handle side and the person, the rim and the near future, the bottom and the past or the distant future, the saucer and wishes, reading shapes and how clear they are),
 "tips": ["4 tips, one sentence each"],
 "symbols": [ { "id": "as given", "name": "as given", "meaning": "what it is a sign of, the main meaning first, then what changes it, 28-45 words" } ]
}
Exactly these 60 symbols, in this order (id: name): ${SYMBOLS.map(([id, name]) => `${id}: ${name}`).join(", ")}`),
  ui: async () => ({ ...GUIDE_UI_EN, quiz: QUIZ_EN }),
};

// ---------------------------------------------------------------- translation

const MINOR_NAMES: Partial<Record<Locale, string>> = {
  es: " Minor Arcana: As, Dos … Diez, Sota (Page), Caballero, Reina, Rey de Bastos, Copas, Espadas, Oros.",
  tr: " Minor Arcana: Değnek Ası, Değnek İkilisi … Onlusu, Değnek Prensi (Page), Şövalyesi, Kraliçesi, Kralı; suits Değnek, Kupa, Kılıç, Tılsım.",
  ar: " Minor Arcana: آس العصي، اثنان من العصي … عشرة من العصي، غلام (Page)، فارس، ملكة، ملك العصي; suits العصي، الكؤوس، السيوف، الخماسيات.",
  ru: " Minor Arcana: Туз, Двойка … Десятка, Паж, Рыцарь, Королева, Король Жезлов, Кубков, Мечей, Пентаклей.",
};

const TRANSLATE = (lang: Locale) => `${RULES}
Translate the JSON you are given from English into ${LANGUAGE[lang]}, as a native writer of ${LANGUAGE[lang]} would write it for this site: natural, clear and as direct as the original, not word for word: never soften a hard sentence, and no sentence may sound translated.
Keep every key, every "id" value, every array length and the JSON structure exactly; translate only the string values. Keep {placeholders} like {sign} or {card} unchanged.
${lang === "tr" ? "Turkish: address the reader as 'sen'. Turkish coffee reading is 'kahve falı'; use the words Turkish readers use (fincan, telve, tabak, kulp, niyet)." : ""}${lang === "ar" ? "Arabic: Modern Standard Arabic, addressing the reader in a way that suits any gender where you can." : ""}${lang === "ru" ? "Russian: address the reader as 'вы', and avoid gendered past-tense forms for the reader where you can." : ""}${lang === "es" ? "Spanish: neutral Spanish for Spain and Latin America, address the reader as 'tú'." : ""}
Tarot card names: use the names readers of ${LANGUAGE[lang]} know.${MINOR_NAMES[lang] ?? ""} Zodiac sign names likewise.`;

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
  const shapeErr = (p: string, v: Json) => (p.startsWith("tarot-") ? Object.keys(v).length === 7 : p === "tarotA" || p === "tarotB" ? Object.keys(v).length === 11 : p === "zodiac" ? Object.keys(v).length === 12 : p === "coffee" ? Array.isArray(v.symbols) && v.symbols.length >= 50 : true);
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
  await pool(jobs, 12);
}

main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
