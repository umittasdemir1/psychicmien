/**
 * Writes the weekly horoscope email's texts (api/src/weekly.ts, #43) in every site language to src/data/horoscopes/weekly.json.
 *
 * Runs in the daily horoscopes job: from Thursday on it writes the week that begins on the next Monday, once; a language that
 * failed is tried again by the next run. The week that runs now stays in the file.
 *
 * Env: OPENAI_API_KEY, OPENAI_MODEL, optional OPENAI_EFFORT. Optional argument --week=YYYY-MM-DD (a Monday): writes that week again.
 */
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { ask } from "./lib/ask.ts";
import { VOICE } from "./lib/voice.ts";
import { LOCALES, type Locale } from "../src/i18n/locales.ts";
import { SIGN_NAMES, SIGN_SLUGS, type SignSlug } from "../src/lib/zodiac.ts";

const OUT = new URL("../src/data/horoscopes/weekly.json", import.meta.url);
const LANGUAGE_NAMES: Record<Locale, string> = { en: "English", es: "Spanish", tr: "Turkish", ar: "Arabic", ru: "Russian" };
const DAY = 86_400_000;
const TITLE = 60;
const PARTS = ["title", "general", "love", "work"] as const;
type Texts = Record<SignSlug, Record<(typeof PARTS)[number], string>>;
interface Week { week: string; texts: Partial<Record<Locale, Texts>> }

const SYSTEM = `${VOICE}
You write the weekly horoscope email, speaking to one person of the sign. It arrives on Monday morning and covers Monday to Sunday.
Each has:
- "title": at most ${TITLE - 10} characters, the email's subject. The verdict of this sign's week in plain words, clear at once to somebody who has not read the text, about love, money, people or work. No sign name, no colon, no exclamation mark, no question that is not answered.
- "general": 70 to 90 words. What the week brings, which part of it is hard and which is easy (name the days), and what to do.
- "love": 45 to 60 words. For a reader in a relationship and for a single one.
- "work": 45 to 60 words. Work and money.
Real weeks differ: across the twelve signs about a third are plainly difficult, a third plainly good, the rest mixed. No two signs share a theme. Speak of what nearly everybody lives; never of selling things, courses or repairs.
Do not mention the website, products, tarot cards or that the text is generated.
Answer with a JSON object only.`;

function complete(raw: Record<string, unknown>, what: string): Texts {
  return Object.fromEntries(SIGN_SLUGS.map((s) => {
    const v = raw[s] as Record<string, unknown> | undefined;
    return [s, Object.fromEntries(PARTS.map((p) => {
      const text = typeof v?.[p] === "string" ? (v[p] as string).trim() : "";
      if (text.length < (p === "title" ? 5 : 80) || (p === "title" && text.length > TITLE + 15)) throw new Error(`${what}: ${s}, ${p}: ${text ? `${text.length} characters` : "missing"}`);
      return [p, p === "title" ? text.replace(/(?<!\.)\.$/, "") : text];
    }))];
  })) as Texts;
}
/** A slip (a missing sign, a title too long) is asked for once more. */
async function twice(make: () => Promise<Texts>) {
  try { return await make(); } catch (e) { console.error(`again: ${e instanceof Error ? e.message : e}`); return make(); }
}

async function main() {
  const forced = process.argv.find((a) => a.startsWith("--week="))?.slice(7);
  const today = Date.parse(`${new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(new Date())}T00:00:00Z`);
  const since = (new Date(today).getUTCDay() + 6) % 7; // days since Monday
  const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
  const running = iso(today - since * DAY);
  if (forced && (!/^\d{4}-\d{2}-\d{2}$/.test(forced) || new Date(forced).getUTCDay() !== 1)) throw new Error(`Not a Monday: ${forced}`);
  // from Thursday the coming week; on Monday itself the one that is due, if it is still not there
  const week = forced ?? (since >= 3 ? iso(today + (7 - since) * DAY) : running);
  const had = existsSync(OUT) ? (JSON.parse(await readFile(OUT, "utf8")) as { weeks: Week[] }).weeks : [];
  if (!forced && since > 0 && since < 3) return console.log("Weekly horoscopes: nothing due");
  const old = forced ? undefined : had.find((w) => w.week === week);
  if (old && LOCALES.every((l) => old.texts[l])) return console.log(`Weekly horoscopes for ${week}: already written`);

  const before = had.filter((w) => w.week < week).at(-1)?.texts.en;
  const en = old?.texts.en ?? await twice(async () => complete(await ask(SYSTEM,
    `Write the horoscopes for the week of ${week} to ${iso(Date.parse(week) + 6 * DAY)}. Return a JSON object whose keys are exactly: ${SIGN_SLUGS.map((s) => `"${s}" (${SIGN_NAMES.en[s]})`).join(", ")}. Each value is an object with ${PARTS.map((p) => `"${p}"`).join(", ")}.${before ? `\nLast week's titles; do not repeat their themes for the same sign: ${JSON.stringify(Object.fromEntries(SIGN_SLUGS.map((s) => [s, before[s].title])))}` : ""}`), "English"));
  const texts: Week["texts"] = { ...old?.texts, en };
  await Promise.all(LOCALES.map(async (lang) => {
    if (texts[lang]) return;
    try {
      texts[lang] = await twice(async () => complete(await ask(
        `You are a professional translator for an astrology website. Translate naturally for native ${LANGUAGE_NAMES[lang]} readers, as direct as the original: never soften a hard sentence. Speak to one person, informally${lang === "ru" ? " but with вы" : ""}, and never let the wording assume the reader's gender${lang === "ar" ? " (masculine address is fine); write Modern Standard Arabic, no dialect words" : ""}. A title has at most ${TITLE} characters and reads like a native's own sentence. Keep the same JSON keys. Answer with a JSON object only.`,
        `Translate the values of this JSON object:\n${JSON.stringify(en)}`), LANGUAGE_NAMES[lang]));
    } catch (e) { console.error(`${LANGUAGE_NAMES[lang]} skipped: ${e instanceof Error ? e.message : e}`); }
  }));
  const weeks = [...had.filter((w) => w.week !== week && w.week >= running), { week, texts }].sort((a, b) => a.week.localeCompare(b.week));
  await writeFile(OUT, JSON.stringify({ weeks }, null, 1) + "\n");
  console.log(`Weekly horoscopes for ${week}: ${Object.keys(texts).join(", ")}`);
}
main().catch((e: unknown) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
