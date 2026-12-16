/**
 * Translates each Etsy reading's name, detail line and description into the site's other languages, into
 * src/data/etsy/translations.json. Runs in the Etsy sync job right after scripts/sync-etsy.ts.
 *
 * Each translation stores a hash of the English text it was made from. A reading is translated again only when its
 * English title or description changed (or a language is missing), so after the first run most syncs make no request.
 * Translations of readings no longer in the shop are dropped. A reading whose translation fails keeps its old one if
 * the text has not changed, otherwise it has none and its pages show the English text (and are not indexed in that
 * language, see src/pages/[lang]/readings/[id].astro). The job fails only if OPENAI_* is missing.
 *
 * Env: OPENAI_API_KEY, OPENAI_MODEL (required), optional OPENAI_EFFORT. Optional --force to translate everything.
 */
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { LOCALES, type Locale } from "../src/i18n/locales.ts";

const LISTINGS = new URL("../src/data/etsy/listings.json", import.meta.url);
const OUT = new URL("../src/data/etsy/translations.json", import.meta.url);
const LANGUAGE_NAMES: Record<Locale, string> = { en: "English", es: "Spanish", tr: "Turkish", ar: "Arabic", ru: "Russian" };
const TARGETS = LOCALES.filter((l) => l !== "en");

interface Listing { id: number; title: string; description: string }
export interface ListingText { name: string; detail: string | null; description: string }
interface Entry { hash: string; texts: Partial<Record<Locale, ListingText>> }
type File = { listings: Record<string, Entry> };

// The same split as src/lib/etsy.ts (shortTitle / titleDetail), so the translated parts match what pages show.
const splitTitle = (title: string) => {
  const parts = title.split(/\s+[-|–]\s+/);
  const head = parts[0]!.trim();
  const name = head.replace(/^same hour\s+/i, "").trim() || head;
  const detail = parts.slice(1).join(" · ").replace(/^same hour\s*/i, "").trim() || null;
  return { name, detail };
};

const hashOf = (l: Listing) => createHash("sha256").update(`${l.title}\n${l.description}`).digest("hex").slice(0, 16);

const SYSTEM = `You translate product texts of a psychic and tarot reading shop into ${TARGETS.map((l) => LANGUAGE_NAMES[l]).join(", ")}.
Write as a native copywriter for each language: natural, warm, clear; use the words people in that language really search for
(for example Turkish "tarot falı", "aşk falı", "kahve falı"; Spanish "lectura de tarot"; Russian "гадание на таро").
Keep the meaning exact: never add promises, prices, delivery times or claims that are not in the English text.
Keep the description's layout: the same blank lines between blocks, one item per line in lists with the same bullet or
number at the start, short headings on their own line. Keep names (PsychicMien, Mien, Etsy) and emoji as they are.
Answer with a JSON object only.`;

async function ask(input: string): Promise<Record<string, unknown>> {
  const key = process.env.OPENAI_API_KEY?.trim();
  const model = process.env.OPENAI_MODEL?.trim();
  if (!key || !model) throw new Error("OPENAI_API_KEY and OPENAI_MODEL must be set");
  const effort = process.env.OPENAI_EFFORT?.trim();
  const res = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model,
      instructions: SYSTEM,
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

/** One request per reading for all languages; returns only the languages that came back complete. */
async function translate(l: Listing): Promise<Partial<Record<Locale, ListingText>>> {
  const { name, detail } = splitTitle(l.title);
  const source = { name, detail, description: l.description };
  const raw = await ask(
    // The input itself must mention JSON (OpenAI's json_object check).
    `Translate this JSON object into each of these languages: ${TARGETS.join(", ")}. Return a JSON object whose keys are ` +
      `exactly ${TARGETS.map((t) => `"${t}"`).join(", ")}; each value is an object with the same keys as the input ` +
      `("name", "detail", "description"); "detail" stays null when it is null.\n${JSON.stringify(source)}`,
  );
  const out: Partial<Record<Locale, ListingText>> = {};
  for (const lang of TARGETS) {
    const v = raw[lang] as Partial<ListingText> | undefined;
    const okName = typeof v?.name === "string" && v.name.trim().length > 0;
    const okDesc = typeof v?.description === "string" && v.description.trim().length >= l.description.trim().length * 0.4;
    if (!okName || !okDesc) {
      console.error(`${l.id} ${LANGUAGE_NAMES[lang]}: incomplete answer, skipped`);
      continue;
    }
    out[lang] = {
      name: v!.name!.trim(),
      detail: detail && typeof v!.detail === "string" && v!.detail.trim() ? v!.detail.trim() : null,
      description: v!.description!.trim(),
    };
  }
  return out;
}

async function main() {
  const force = process.argv.includes("--force");
  const { listings } = JSON.parse(await readFile(LISTINGS, "utf8")) as { listings: Listing[] };
  const old: File = await readFile(OUT, "utf8").then((s) => JSON.parse(s) as File).catch(() => ({ listings: {} }));

  const next: File = { listings: {} };
  let asked = 0, failed = 0;
  for (const l of listings.filter((x) => x.id)) {
    const hash = hashOf(l);
    const prev = old.listings[String(l.id)];
    const same = prev?.hash === hash && !force;
    const missing = TARGETS.filter((t) => !same || !prev?.texts[t]);
    if (!missing.length) {
      next.listings[String(l.id)] = prev!;
      continue;
    }
    asked++;
    try {
      const texts = await translate(l);
      next.listings[String(l.id)] = { hash, texts: { ...(same ? prev!.texts : {}), ...texts } };
    } catch (e) {
      failed++;
      console.error(`${l.id}: ${e instanceof Error ? e.message : e}`);
      if (same) next.listings[String(l.id)] = prev!;
    }
  }

  await writeFile(OUT, JSON.stringify(next, null, 1) + "\n");
  console.log(`Translations: ${listings.length} readings, ${asked} translated now, ${failed} failed`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
