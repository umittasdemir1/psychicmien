/**
 * Writes what the free draw says (2026-12-23): for each of the 22 Major Arcana, upright and reversed, three keywords and
 * a text of its own for every place a card can fall in (past, present, future; the yes-or-no answer; you, them, the bond;
 * situation, obstacle, advice), in every site language, to src/data/draw/{lang}.json. English first, then each language
 * from it. A card already there is kept: delete it to write it again. Voice: scripts/lib/voice.ts.
 *   node --env-file=.env.local --experimental-strip-types scripts/write-draw.ts [--cards=13,16]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { LOCALES, type Locale } from "../src/i18n/locales.ts";
import { TAROT_EN, TAROT_SLUGS } from "../src/lib/guides-source.ts";
import { VOICE } from "./lib/voice.ts";

const PLACES = ["past", "present", "future", "answer", "you", "them", "bond", "situation", "obstacle", "advice"] as const;
type Side = { keys: string[] } & Record<(typeof PLACES)[number], string>;
type Cards = Record<string, { up: Side; rev: Side }>;
const DIR = new URL("../src/data/draw/", import.meta.url);
mkdirSync(DIR, { recursive: true });
const file = (l: Locale) => new URL(`${l}.json`, DIR);
const out = Object.fromEntries(LOCALES.map((l) => [l, existsSync(file(l)) ? JSON.parse(readFileSync(file(l), "utf8")) : {}])) as Record<Locale, Cards>;
const save = (l: Locale) => writeFileSync(file(l), `${JSON.stringify(Object.fromEntries(TAROT_SLUGS.slice(0, 22).filter((s) => out[l][s]).map((s) => [s, out[l][s]])), null, 1)}\n`);

// docs/icerik/tarot-evet-hayir.md: Y yes, N no, M not clear; a reversed card is a no
const ANSWER = "YYMYYYYYYMYMMNYNNYNYYY";
const CLASSIC = new Map([...readFileSync(new URL("../docs/icerik/tarot-klasik-anlamlar.txt", import.meta.url), "utf8").matchAll(/^(\d+) \| (.*?) \| (.*)$/gm)].map((m) => [Number(m[1]), m] as const));
const LANGUAGE: Record<Locale, string> = {
  en: "English", es: "neutral Spanish, tú, never assuming the reader's or the other person's gender",
  tr: "Turkish, sen. Natural spoken Turkish as a good Turkish card reader says it, short clear sentences",
  ar: "Modern Standard Arabic, plain, in forms that suit any gender where you can",
  ru: "Russian, вы, no gendered past-tense forms for the reader",
};

let tokensIn = 0, tokensOut = 0;
async function ask(input: string): Promise<Cards> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: { authorization: `Bearer ${process.env.OPENAI_API_KEY!.trim()}`, "content-type": "application/json" },
        body: JSON.stringify({ model: process.env.OPENAI_MODEL!.trim(), store: false, reasoning: { effort: "low" }, text: { format: { type: "json_object" } }, instructions: VOICE, input: `${input}\nAnswer with the JSON object only.` }),
        signal: AbortSignal.timeout(600_000),
      });
      if (!res.ok) throw new Error(`OpenAI ${res.status}`);
      const data = await res.json() as { usage: { input_tokens: number; output_tokens: number }; output: { type: string; content?: { text?: string }[] }[] };
      tokensIn += data.usage.input_tokens; tokensOut += data.usage.output_tokens;
      return JSON.parse(data.output.filter((o) => o.type === "message").flatMap((o) => o.content ?? []).map((c) => c.text ?? "").join("")) as Cards;
    } catch (e) { if (attempt >= 3) throw e; console.error("again:", e instanceof Error ? e.message : e); }
  }
}
const whole = (c: Cards[string] | undefined) => !!c && [c.up, c.rev].every((s) => s?.keys?.length === 3 && PLACES.every((p) => (s[p] ?? "").length > 60));

const SHAPE = `{ "<slug>": { "up": { "keys": [3 keywords, lower case, each at most 14 characters], ${PLACES.map((p) => `"${p}": "…"`).join(", ")} }, "rev": { the same } } }`;
const TASK = `The free three-card draw. For each card below, upright ("up") and reversed ("rev"), write what it says in each place it can fall in. Every text is 40 to 55 words, 3 or 4 sentences, complete in itself, to the reader as "you", about any subject (they asked in their mind), with real content: what is going on, how it plays out, what it costs or brings.
- past: what happened and what it left behind. present: what is going on now. future: where this is heading if nothing changes.
- answer: the yes-or-no reading. Start with the answer given for the card ("Yes.", "No.", "Not clear yet.") and say why, and what stands in the way or helps.
- you: the reader's own part in the love matter. them: the other person, how they really behave and what they want. bond: what is truly between the two, whether it holds. (them and bond must also make sense for someone they have only an eye on.)
- situation: how the matter stands. obstacle: what blocks it (even a good card is a problem here: say which). advice: what to do, a clear step.
The ten texts of a card share its meaning but must not repeat each other's sentences. Do not name the card and do not write "upright" or "reversed". Do not open several texts the same way.
Talk about life as people live it (a partner, an ex, family, friends, money, work, a home, a decision, a habit), not like a contract: avoid "arrangement", "terms", "the matter", "deal". Where you cannot know the subject, stay with people and what they do. Each card must be recognisable: someone who knows tarot should be able to name it from the text (the Devil: obsession, addiction, lust, being trapped; the Moon: lies, fear, what is hidden; the Tower: sudden collapse).
The classic meaning given sets the weight; where today's common reading of a card differs from it (the Star as hope, for example), follow today's. A reversed card is not automatically mild: say what goes wrong.
Shape: ${SHAPE}`;

const only = process.argv.find((a) => a.startsWith("--cards="))?.split("=")[1]?.split(",").map(Number);
const all = Array.from({ length: 22 }, (_, n) => n).filter((n) => !only || only.includes(n));
const says = (c: string) => ({ Y: "Yes", N: "No", M: "Not clear yet" })[c]!;

async function write(lang: Locale, ns: number[]) {
  ns = ns.filter((n) => !whole(out[lang][TAROT_SLUGS[n]!]));
  if (!ns.length) return;
  const slugs = ns.map((n) => TAROT_SLUGS[n]!);
  const r = lang === "en"
    ? await ask(`${TASK}\nCards:\n${ns.map((n) => `"${TAROT_SLUGS[n]}" ${TAROT_EN[n]![0]} (${TAROT_EN[n]![1]}); classic upright: ${CLASSIC.get(n)![2]}; answer ${says(ANSWER[n]!)}; classic reversed: ${CLASSIC.get(n)![3]}; answer No`).join("\n")}`)
    : await ask(`Write this JSON object again in ${LANGUAGE[lang]}. You are a native writer, not a translator: keep every meaning, its weight and its directness, but say it the way a native reader of cards would. Never soften, never leave a sentence sounding translated. Same keys, same shape, 3 keywords of at most 14 characters. The answer texts open with the language's own "Yes." / "No." / "Not clear yet."\n${JSON.stringify(Object.fromEntries(slugs.map((s) => [s, out.en[s]])))}`);
  for (const s of slugs) if (whole(r[s])) out[lang][s] = r[s]!; else console.error(`${lang} ${s}: not whole`);
  save(lang);
}
const chunks: number[][] = [];
for (let i = 0; i < all.length; i++) chunks.push([all[i]!]);
const t0 = Date.now();
await Promise.all(chunks.map(async (c) => { await write("en", c); await Promise.all(LOCALES.filter((l) => l !== "en").map((l) => write(l, c).catch((e) => console.error(l, c, String(e))))); }));
console.log(`${Math.round((Date.now() - t0) / 1000)} s, in ${tokensIn}, out ${tokensOut}`);
