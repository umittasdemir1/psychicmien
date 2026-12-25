/**
 * Translates each reading's name, detail line and description from English into the site's other languages, in
 * WizyClub's catalogue (D1 product_texts; the English is written in the panel: WizyClub mode → Ürünler). Runs in the
 * sync job just before scripts/sync-products.ts, which writes the catalogue for the build.
 *
 * Each translation keeps the hash of the English words it was made from (source_hash, textHash() in
 * scripts/lib/products.ts). A reading is translated again only when its English changed or a language is missing, so
 * most runs make no request. A translation written by hand in the panel takes the current hash and is left alone. A
 * reading whose translation fails keeps its old one; its pages show the English text in a missing language (and are not
 * indexed in it, see src/pages/[lang]/readings/[reading].astro). Archived readings are skipped.
 *
 * The words a reading's form says in its own way (product_texts.form, migration 0028) are translated the same way, after
 * the texts: a language is made again when its form_hash is not the hash of the English ones (jsonHash()).
 *
 * Four readings are translated at a time, each written to D1 as soon as it is done, so a run cut short keeps its work.
 * A run stops starting new readings after TRANSLATE_BUDGET_SECONDS (default 600); the next sync carries on.
 *
 * Env: OPENAI_API_KEY, OPENAI_MODEL (required), optional OPENAI_EFFORT, TRANSLATE_BUDGET_SECONDS; CLOUDFLARE_API_TOKEN,
 * CLOUDFLARE_ACCOUNT_ID. Optional --force to translate everything, --only=<id> for one reading.
 */
import { D1, d1Query } from "./lib/d1.ts";
import { jsonHash, LANGS, now, textHash, type Lang, type ProductText } from "./lib/products.ts";

const LANGUAGE_NAMES: Record<Lang, string> = { en: "English", es: "Spanish", tr: "Turkish", ar: "Arabic", ru: "Russian" };
const TARGETS = LANGS.filter((l) => l !== "en");

const SYSTEM = `You translate product texts of a psychic and tarot reading shop into ${TARGETS.map((l) => LANGUAGE_NAMES[l]).join(", ")}.
Write as a native copywriter for each language: natural, warm, clear; use the words people in that language really search for
(for example Turkish "tarot falı", "aşk falı", "kahve falı"; Spanish "lectura de tarot"; Russian "гадание на таро").
Address the reader the way the rest of the site does: Turkish "sen" (never "siz"), Spanish "tú", Russian "вы",
Arabic second person singular; the shop speaks in the first person ("I") as in the English text.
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
async function translate(id: number, source: ProductText, langs: Lang[]): Promise<Partial<Record<Lang, ProductText>>> {
  const raw = await ask(
    // The input itself must mention JSON (OpenAI's json_object check).
    `Translate this JSON object into each of these languages: ${langs.join(", ")}. Return a JSON object whose keys are ` +
      `exactly ${langs.map((t) => `"${t}"`).join(", ")}; each value is an object with the same keys as the input ` +
      `("name", "detail", "description"); "detail" stays null when it is null.\n${JSON.stringify(source)}`,
  );
  const out: Partial<Record<Lang, ProductText>> = {};
  for (const lang of langs) {
    const v = raw[lang] as Partial<ProductText> | undefined;
    const okName = typeof v?.name === "string" && v.name.trim().length > 0;
    const okDesc = typeof v?.description === "string" && v.description.trim().length >= source.description.trim().length * 0.4;
    if (!okName || !okDesc) {
      console.error(`${id} ${LANGUAGE_NAMES[lang]}: incomplete answer, skipped`);
      continue;
    }
    out[lang] = {
      name: v!.name!.trim(),
      detail: source.detail && typeof v!.detail === "string" && v!.detail.trim() ? v!.detail.trim() : null,
      description: v!.description!.trim(),
    };
  }
  return out;
}

type FormWords = Record<string, Record<string, string>>;

/** A reading's own form words in all languages; only the languages that came back whole, with every "{n}" in place. */
async function translateForm(id: number, source: FormWords, langs: Lang[]): Promise<Partial<Record<Lang, FormWords>>> {
  const raw = await ask(
    `These are the labels ("l") and hints ("h") of an order form's fields. Translate this JSON object into each of these ` +
      `languages: ${langs.join(", ")}. Return a JSON object whose keys are exactly ${langs.map((t) => `"${t}"`).join(", ")}; each ` +
      `value is an object with the same keys as the input. Keep "{n}" (a number) as it is.\n${JSON.stringify(source)}`,
  );
  const out: Partial<Record<Lang, FormWords>> = {};
  for (const lang of langs) {
    const v = raw[lang] as FormWords | undefined;
    const words: FormWords = {};
    let whole = true;
    for (const [field, own] of Object.entries(source)) {
      words[field] = {};
      for (const [key, en] of Object.entries(own)) {
        const w = v?.[field]?.[key];
        if (typeof w !== "string" || !w.trim() || en.includes("{n}") !== w.includes("{n}")) whole = false;
        else words[field]![key] = w.trim();
      }
    }
    if (whole) out[lang] = words;
    else console.error(`${id} form ${LANGUAGE_NAMES[lang]}: incomplete answer, skipped`);
  }
  return out;
}

/** The forms' own words, where the English changed or a language has none. */
async function translateForms(force: boolean, only: number | null, deadline: number) {
  const rows = (await d1Query<{ product_id: number; lang: Lang; form: string | null; form_hash: string | null }>(
    D1.wizyclub,
    `SELECT t.product_id, t.lang, t.form, t.form_hash FROM product_texts t JOIN products p ON p.id = t.product_id WHERE p.status != 'archived'`,
  ))!;
  let done = 0;
  for (const en of rows.filter((r) => r.lang === "en" && r.form && (!only || r.product_id === only))) {
    const hash = jsonHash(en.form!);
    // (a language without a row has no texts yet: it follows once those are translated)
    const langs = rows.filter((r) => r.product_id === en.product_id && r.lang !== "en" && (force || !r.form || r.form_hash !== hash)).map((r) => r.lang);
    if (!langs.length || Date.now() > deadline) continue;
    try {
      for (const [lang, words] of Object.entries(await translateForm(en.product_id, JSON.parse(en.form!) as FormWords, langs))) {
        // only if the English is still the one translated
        await d1Query(
          D1.wizyclub,
          `UPDATE product_texts SET form = ?3, form_hash = ?4, updated_at = ?5 WHERE product_id = ?1 AND lang = ?2
             AND EXISTS (SELECT 1 FROM product_texts e WHERE e.product_id = ?1 AND e.lang = 'en' AND e.form = ?6)`,
          [en.product_id, lang, JSON.stringify(words), hash, now(), en.form!],
        );
      }
      done++;
    } catch (e) {
      console.error(`${en.product_id} form: ${e instanceof Error ? e.message : e}`);
    }
  }
  console.log(`Forms: ${done} translated now`);
}

interface TextRow extends ProductText { product_id: number; lang: Lang; source_hash: string | null }

async function main() {
  if (!process.env.OPENAI_API_KEY?.trim() || !process.env.OPENAI_MODEL?.trim()) throw new Error("OPENAI_API_KEY and OPENAI_MODEL must be set");
  const force = process.argv.includes("--force");
  const only = Number(process.argv.find((a) => a.startsWith("--only="))?.slice("--only=".length)) || null;
  const deadline = Date.now() + Number(process.env.TRANSLATE_BUDGET_SECONDS || 600) * 1000;
  const rows = await d1Query<TextRow>(
    D1.wizyclub,
    `SELECT t.product_id, t.lang, t.name, t.detail, t.description, t.source_hash FROM product_texts t
     JOIN products p ON p.id = t.product_id WHERE p.status != 'archived'`,
  );
  if (!rows) throw new Error("CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID must be set");

  const todo: { id: number; en: ProductText; hash: string; langs: Lang[] }[] = [];
  for (const en of rows.filter((r) => r.lang === "en" && (!only || r.product_id === only))) {
    const source = { name: en.name, detail: en.detail, description: en.description };
    const hash = textHash(source);
    const langs = TARGETS.filter((l) => force || rows.find((r) => r.product_id === en.product_id && r.lang === l)?.source_hash !== hash);
    if (langs.length) todo.push({ id: en.product_id, en: source, hash, langs });
  }

  let done = 0, failed = 0, skipped = 0;
  const worker = async () => {
    for (let job = todo.shift(); job; job = todo.shift()) {
      if (Date.now() > deadline) { skipped++; continue; }
      try {
        const texts = await translate(job.id, job.en, job.langs);
        for (const [lang, t] of Object.entries(texts) as [Lang, ProductText][]) {
          // the English may have changed in the panel while this ran: write only if it is still the one translated
          await d1Query(
            D1.wizyclub,
            `INSERT INTO product_texts (product_id, lang, name, detail, description, source_hash, updated_at)
             SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 FROM product_texts e
             WHERE e.product_id = ?1 AND e.lang = 'en' AND e.name = ?8 AND e.description = ?9 AND COALESCE(e.detail, '') = ?10
             ON CONFLICT (product_id, lang) DO UPDATE SET name = excluded.name, detail = excluded.detail,
               description = excluded.description, source_hash = excluded.source_hash, updated_at = excluded.updated_at`,
            [job.id, lang, t.name, t.detail, t.description, job.hash, now(), job.en.name, job.en.description, job.en.detail ?? ""],
          );
        }
        done++;
      } catch (e) {
        failed++;
        console.error(`${job.id}: ${e instanceof Error ? e.message : e}`);
      }
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  console.log(`Translations: ${done} readings translated now, ${failed} failed, ${skipped} left for the next run`);
  await translateForms(force, only, deadline);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
