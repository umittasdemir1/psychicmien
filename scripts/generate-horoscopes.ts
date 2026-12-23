/**
 * Writes the horoscopes of today and the two days after it (Türkiye's days) in every site language to src/data/horoscopes/daily.json.
 *
 * Runs in GitHub Actions a few times a day; a day already written is left alone, so a second run costs nothing. One
 * OpenAI request writes the English texts, then one request per other language translates them (5 requests a day). A
 * translation that fails is tried again by the next run; the run fails only when the English texts cannot be produced.
 *
 * Env: OPENAI_API_KEY, OPENAI_MODEL (required, no default), optional OPENAI_EFFORT (reasoning effort).
 * Optional argument --date=YYYY-MM-DD: writes that day again.
 */
import { readFile, writeFile } from "node:fs/promises";
import { VOICE } from "./lib/voice.ts";
import { LOCALES, type Locale } from "../src/i18n/locales.ts";
import { SIGN_NAMES, SIGN_SLUGS, type SignSlug } from "../src/lib/zodiac.ts";

const OUT = new URL("../src/data/horoscopes/daily.json", import.meta.url);
const LANGUAGE_NAMES: Record<Locale, string> = { en: "English", es: "Spanish", tr: "Turkish", ar: "Arabic", ru: "Russian" };

const SYSTEM = `${VOICE}
You write the daily horoscopes, speaking to one person of the sign.
Each horoscope has four parts, each one flowing paragraph:
- "general": 90 to 110 words. The day as a whole: what it is likely to bring and how to meet it.
- "love": 60 to 75 words. Love that day, with something for a reader in a relationship and something for a single one.
- "work": 60 to 75 words. Work and money that day.
- "mood": 45 to 60 words. The reader's mood and energy that day, and what drives it.
Real days differ: some are good, some are hard, most are mixed. Across the twelve signs about a third have a plainly difficult day (a quarrel, money going out, a refusal, a delay, tiredness, someone letting them down), a third a plainly good one, and the rest are mixed; within a sign the four parts need not agree. Never turn a hard day into a good one at the end.
Say what is likely to happen first, then what to do about it. Speak of what matters in life (people, love, money, work, decisions), not of trivia such as playlists, receipts and tidy desks. Each sign is read by thousands: be definite about the kind of thing (a quarrel over money, someone breaking a promise, good news at work, an ex getting in touch), but do not invent a scene with its own backstory, props and minor characters that would fit only one person. The readers live in many countries and faiths: no holidays, seasons or customs. The parts do not repeat one another, and no two signs open the same way.
Do not mention the website, products, tarot cards or that the text is generated.
Answer with a JSON object only.`;

const PARTS = ["general", "love", "work", "mood"] as const;
type Texts = Partial<Record<SignSlug, Record<(typeof PARTS)[number], string>>>;

function arg(name: string): string | undefined {
  return process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
}

async function ask(instructions: string, input: string): Promise<Record<string, unknown>> {
  const key = process.env.OPENAI_API_KEY?.trim();
  const model = process.env.OPENAI_MODEL?.trim();
  if (!key || !model) throw new Error("OPENAI_API_KEY and OPENAI_MODEL must be set");
  const effort = process.env.OPENAI_EFFORT?.trim();
  const res = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model,
      instructions,
      input,
      text: { format: { type: "json_object" } },
      ...(effort ? { reasoning: { effort } } : {}),
      store: false,
    }),
    signal: AbortSignal.timeout(300_000),
  });
  if (!res.ok) {
    const body = (await res.text().catch(() => "")).replace(/sk-[A-Za-z0-9_-]+/g, "sk-…").slice(0, 300);
    throw new Error(`OpenAI ${res.status}: ${body}`);
  }
  const data = (await res.json()) as { output?: { type?: string; content?: { type?: string; text?: string }[] }[] };
  const text = (data.output ?? [])
    .filter((o) => o.type === "message")
    .flatMap((o) => o.content ?? [])
    .filter((c) => c.type === "output_text")
    .map((c) => c.text ?? "")
    .join("");
  return JSON.parse(text) as Record<string, unknown>;
}

/** Keeps only the 12 sign keys with their four parts; throws when any is missing. */
function complete(raw: Record<string, unknown>, what: string): Texts {
  const out: Texts = {};
  for (const s of SIGN_SLUGS) {
    const v = raw[s] as Record<string, unknown> | undefined;
    out[s] = Object.fromEntries(PARTS.map((p) => {
      const text = v?.[p];
      if (typeof text !== "string" || text.trim().length < 40) throw new Error(`${what}: missing or too short text for ${s}, ${p}`);
      return [p, text.trim()];
    })) as Texts[SignSlug];
  }
  return out;
}

interface Day { date: string; generatedAt: string; texts: Partial<Record<Locale, Texts>> }

/** Writes what a day still misses: the English texts, then every translation not there yet. */
async function write(date: string, had?: Day, before: Day[] = []): Promise<Day> {
  const weekday = new Intl.DateTimeFormat("en", { weekday: "long", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
  const signs = SIGN_SLUGS.map((s) => `"${s}" (${SIGN_NAMES.en[s]})`).join(", ");
  const en = had?.texts.en ?? complete(
    await ask(SYSTEM, `Write the horoscopes for ${weekday}, ${date}. Return a JSON object whose keys are exactly: ${signs}. Each value is an object with the four parts: ${PARTS.map((p) => `"${p}"`).join(", ")}.${before.length ? `\nThe days before, as each sign's opening; today must bring that sign something different in kind, and open differently:\n${before.map((d) => SIGN_SLUGS.map((s) => `${d.date} ${s}: ${d.texts.en?.[s]?.general.split(/(?<=[.!?]) /).slice(0, 2).join(" ")}`).join("\n")).join("\n")}` : ""}`),
    "English",
  );

  const texts: Day["texts"] = { ...had?.texts, en };
  await Promise.all(LOCALES.map(async (lang) => {
    if (texts[lang]) return;
    try {
      const raw = await ask(
        `You are a professional translator for a psychic and tarot website. Translate naturally for native ${LANGUAGE_NAMES[lang]} readers, as direct as the original: never soften a hard sentence. Keep the same JSON keys. Answer with a JSON object only.`,
        // The input itself must mention JSON: OpenAI ignores the instructions for this json_object check.
        `Translate the values of this JSON object:\n${JSON.stringify(en)}`,
      );
      texts[lang] = complete(raw, LANGUAGE_NAMES[lang]);
    } catch (e) {
      console.error(`${LANGUAGE_NAMES[lang]} skipped: ${e instanceof Error ? e.message : e}`);
    }
  }));
  console.log(`Horoscopes for ${date}: ${Object.keys(texts).join(", ")}`);
  return { date, generatedAt: new Date().toISOString(), texts };
}

/** The day in Türkiye, `add` days from now. */
const day = (add: number) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(new Date(Date.now() + add * 86_400_000));

async function main() {
  const forced = arg("date");
  if (forced && !/^\d{4}-\d{2}-\d{2}$/.test(forced)) throw new Error(`Bad --date: ${forced}`);

  // Yesterday stays: west of Türkiye it is still that day for a while.
  const { days } = JSON.parse(await readFile(OUT, "utf8")) as { days: Day[] };
  // (a day in the old form, one text a sign, is written again)
  const kept = new Map(days.filter((d) => d.date >= day(-1) && d.texts.en?.aries?.general).map((d) => [d.date, d]));
  const save = () => writeFile(OUT, JSON.stringify({ days: [...kept.values()].sort((a, b) => a.date.localeCompare(b.date)) }, null, 1) + "\n");
  await save();
  for (const date of forced ? [forced] : [day(0), day(1), day(2)]) {
    const had = forced ? undefined : kept.get(date);
    if (had && LOCALES.every((l) => had.texts[l])) { console.log(`Horoscopes for ${date}: already written`); continue; }
    kept.set(date, await write(date, had, [...kept.values()].filter((d) => d.date < date)));
    await save();
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
