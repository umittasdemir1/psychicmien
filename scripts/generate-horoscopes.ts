/**
 * Writes the day's 12 horoscopes in every site language to src/data/horoscopes/daily.json.
 *
 * Runs in GitHub Actions once a day just after 00:00 UTC. One OpenAI request writes the English texts, then one
 * request per other language translates them (5 requests a day). A language whose translation fails is left out and
 * its pages show the "on its way" message; the run fails only when the English texts cannot be produced.
 *
 * Env: OPENAI_API_KEY, OPENAI_MODEL (required, no default), optional OPENAI_EFFORT (reasoning effort).
 * Optional argument --date=YYYY-MM-DD (default: today, UTC).
 */
import { writeFile } from "node:fs/promises";
import { LOCALES, type Locale } from "../src/i18n/locales.ts";
import { SIGN_NAMES, SIGN_SLUGS, type SignSlug } from "../src/lib/zodiac.ts";

const OUT = new URL("../src/data/horoscopes/daily.json", import.meta.url);
const LANGUAGE_NAMES: Record<Locale, string> = { en: "English", es: "Spanish", tr: "Turkish", ar: "Arabic", ru: "Russian" };

const SYSTEM = `You write the daily horoscopes for a psychic and tarot reading website.
Voice: warm, specific, encouraging, like a trusted reader talking to one person. Plain words, no clichés like "the stars align".
Each horoscope: 70 to 100 words, one paragraph, about love, work or inner life for that day.
Never predict death, illness, accidents or disasters. No medical, legal or financial advice. No guarantees.
Do not mention the website, products, tarot cards or that the text is generated.
Answer with a JSON object only.`;

type Texts = Partial<Record<SignSlug, string>>;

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

/** Keeps only the 12 sign keys with non-empty strings; throws when any sign is missing. */
function complete(raw: Record<string, unknown>, what: string): Texts {
  const out: Texts = {};
  for (const s of SIGN_SLUGS) {
    const v = raw[s];
    if (typeof v !== "string" || v.trim().length < 40) throw new Error(`${what}: missing or too short text for ${s}`);
    out[s] = v.trim();
  }
  return out;
}

async function main() {
  const date = arg("date") ?? new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`Bad --date: ${date}`);
  const weekday = new Intl.DateTimeFormat("en", { weekday: "long", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

  const signs = SIGN_SLUGS.map((s) => `"${s}" (${SIGN_NAMES.en[s]})`).join(", ");
  const en = complete(
    await ask(SYSTEM, `Write the horoscopes for ${weekday}, ${date}. Return a JSON object whose keys are exactly: ${signs}. Each value is that sign's horoscope text.`),
    "English",
  );

  const texts: Partial<Record<Locale, Texts>> = { en };
  for (const lang of LOCALES) {
    if (lang === "en") continue;
    try {
      const raw = await ask(
        `You are a professional translator for a psychic and tarot website. Translate naturally for native ${LANGUAGE_NAMES[lang]} readers, keeping the warm, personal tone. Keep the same JSON keys. Answer with a JSON object only.`,
        // The input itself must mention JSON: OpenAI ignores the instructions for this json_object check.
        `Translate the values of this JSON object:\n${JSON.stringify(en)}`,
      );
      texts[lang] = complete(raw, LANGUAGE_NAMES[lang]);
    } catch (e) {
      console.error(`${LANGUAGE_NAMES[lang]} skipped: ${e instanceof Error ? e.message : e}`);
    }
  }

  await writeFile(OUT, JSON.stringify({ date, generatedAt: new Date().toISOString(), texts }, null, 1) + "\n");
  console.log(`Horoscopes for ${date}: ${Object.keys(texts).join(", ")}`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
