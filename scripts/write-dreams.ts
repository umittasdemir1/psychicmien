/**
 * Writes the dream dictionary once (2026-12-22; run again only to add or rewrite parts), the same way as
 * scripts/write-guides.ts: English first (OpenAI), then translated into es, tr, ar and ru with the same keys.
 *
 * 1. The list (`--stage=list`, run once): src/data/dreams/list.json, the dreams the dictionary holds, each with an
 *    English slug, and the most searched of them (`featured`, in order), which get a page of their own. Chosen by the
 *    model from Miller's "Ten Thousand Dreams Interpreted" (1901, public domain; the structured CC0 copy
 *    github.com/siteboss777-lgtm/miller-dream-dictionary) — only dreams people still have — plus the dreams people
 *    search today, from Google's search suggestions in the five languages (collected 2026-12-22). Inputs:
 *      --miller=<json of [id, headword, start of text]>  --searches=<json of {lang: [[symbol, weight], …]}>
 *    Miller's text is only a list of subjects here: every meaning is written anew, in today's words.
 * 2. The texts (default): src/data/dreams/{lang}.json = { ui, entries: { id: { name, meaning } },
 *    pages: { id: { title, lead, intro, cases, questions } } }. A part already there is kept, so a stopped run goes on
 *    where it stopped; delete an entry to write it again. Edited by hand afterwards when needed.
 *
 *   node --experimental-strip-types scripts/write-dreams.ts [--stage=list …] [--only=es|tr|ar|ru]
 * Its RULES are the old, psychological ones: new texts follow ruyalar.md and are saved with scripts/dreams.mjs.
 * Env: OPENAI_API_KEY, OPENAI_MODEL, optional OPENAI_EFFORT.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { LOCALES, type Locale } from "../src/i18n/locales.ts";
import { DREAM_UI_EN } from "../src/lib/dreams-source.ts";

const DIR = new URL("../src/data/dreams/", import.meta.url);
const LANGUAGE: Record<Locale, string> = { en: "English", es: "Spanish", tr: "Turkish", ar: "Arabic", ru: "Russian" };
type Json = Record<string, unknown>;
type Entry = { name: string; meaning: string };
type Page = { title: string; lead: string; intro: string; cases: { title: string; text: string }[]; questions: string[] };
type DreamFile = { ui?: Json; entries: Record<string, Entry>; pages: Record<string, Page> };
type ListFile = { made: string; updated?: string; symbols: { id: string; en: string }[]; featured: string[]; related?: Record<string, string[]> };

const RULES = `You write for WizyClub, a website of personal tarot, psychic, dream and Turkish coffee readings by a reader called Mien.
Voice: warm, clear and grounded, like a thoughtful reader explaining to one person. Plain words; no clichés; no fake mysticism.
Dreams are read as reflections of the dreamer's own feelings, worries, hopes and changes, never as omens. Never predict death, illness, accidents, disasters, pregnancy, betrayal or money; no medical, legal or financial advice. A dream of death or loss is read as change, an ending or a feeling, never as a warning that someone will die.
Never mention any marketplace or other website, any dream book or author. Do not invent statistics, studies or history.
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
      if (attempt >= 4) throw e;
      console.error(`retry ${attempt}:`, e instanceof Error ? e.message : e);
      await new Promise((r) => setTimeout(r, 3000 * attempt));
    }
  }
}

async function pool(jobs: (() => Promise<void>)[], n: number) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) { const j = i++; await jobs[j]!().catch((e) => console.error(e instanceof Error ? e.message : e)); } }));
}

const chunks = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=").slice(1).join("=");
const readJson = <T,>(file: URL, empty: T): T => (existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : empty);
const writeJson = (file: URL, data: unknown) => writeFileSync(file, `${JSON.stringify(data, null, 1)}\n`);

// ---------------------------------------------------------------- 1. the list

async function makeList() {
  const miller = JSON.parse(readFileSync(arg("miller")!, "utf8")) as [string, string, string][];
  const searches = JSON.parse(readFileSync(arg("searches")!, "utf8")) as Record<string, [string, number][]>;
  const found = new Map<string, string>();
  const add = (list: unknown) => {
    for (const s of (Array.isArray(list) ? list : []) as { id?: string; en?: string }[]) {
      const id = slug(s.id || s.en || "");
      if (id && s.en && !found.has(id)) found.set(id, s.en.trim());
    }
  };
  // the old book, in parts: only the dreams people still have
  await pool(chunks(miller, 280).map((part, k) => async () => {
    const out = await ask(RULES, `Below are the headwords of a dream dictionary from 1901, each with the start of its entry (only to tell what the word means there).
Choose the ones that are still things people commonly dream about today and look up: animals, people and family, the body, actions and situations (falling, being chased, swimming), places, everyday objects, food, nature and weather, feelings, events. Leave out archaic objects, trades and customs, obsolete or rare words, and anything offensive. Merge variants into one (Cat, Cats → Cat; Kiss, Kissing → Kiss). Expect to keep about half.
For each kept one give the modern English dictionary headword (1-3 words, first letter capital, singular unless the dream is usually plural, like Teeth) and its id (lowercase English kebab-case of that headword).
Shape: { "symbols": [ { "id": "snake", "en": "Snake" } ] }
${part.map(([, h, t]) => `${h}: ${t.replace(/\s+/g, " ")}`).join("\n")}`);
    add(out.symbols);
    console.log(`list part ${k + 1}: ${(out.symbols as unknown[] | undefined)?.length ?? 0}`);
  }), 6);

  // what people search today, in five languages, that the book does not have
  const searched = Object.entries(searches).map(([lang, l]) => `${LANGUAGE[lang as Locale]} (most searched first): ${l.slice(0, 260).map(([s]) => s).join(" | ")}`).join("\n\n");
  const modern = await ask(RULES, `A dream dictionary already holds these entries (ids): ${[...found.keys()].join(", ")}.
Below are dream subjects people search for today in five languages, taken from search suggestions. List every common dream subject in them that the dictionary does not hold yet, as dictionary headwords in English (things like Car accident, Phone, Exam, Ex-partner, Zombie, Teeth falling out, Being pregnant, Wedding dress). One entry per subject: map translations and variants to one headword; leave out names of people, songs, brands, places and searches that are not about a dream.
Shape: { "symbols": [ { "id": "car-accident", "en": "Car accident" } ] }

${searched}`);
  add(modern.symbols);
  console.log(`modern: ${(modern.symbols as unknown[] | undefined)?.length ?? 0}, all: ${found.size}`);

  // the most searched, which get a page of their own
  const rank = await ask(RULES, `Here is a dream dictionary (id: headword):
${[...found].map(([id, en]) => `${id}: ${en}`).join("\n")}

And here are the dream subjects people search for today in five languages (most searched first in each):
${searched}

Choose the 180 entries of the dictionary that are searched the most across the five languages together (a subject high in several languages comes first), ordered from the most searched. Use only ids from the dictionary.
Shape: { "featured": ["snake", "teeth-falling-out"] }`);
  const featured = [...new Set(((rank.featured as string[]) ?? []).map(slug))].filter((id) => found.has(id));
  const symbols = [...found].map(([id, en]) => ({ id, en })).sort((a, b) => a.en.localeCompare(b.en, "en"));
  mkdirSync(DIR, { recursive: true });
  writeJson(new URL("list.json", DIR), { made: new Date().toISOString().slice(0, 10), symbols, featured } satisfies ListFile);
  console.log(`list.json: ${symbols.length} dreams, ${featured.length} with a page`);
}

// ---------------------------------------------------------------- 2. the texts

const ENTRY_SHAPE = `{ "entries": { "<id>": { "name": "the dictionary headword", "meaning": "what dreaming of it often reflects, 35-55 words, said to the reader as 'you'; may name one or two common variations of the dream" } } }`;
const PAGE_SHAPE = `{ "pages": { "<id>": {
 "title": "the phrase people search for this dream, e.g. 'Dreaming of snakes' or 'Dreaming about teeth falling out', 2-6 words",
 "lead": "one sentence, 15-25 words, what this dream is most often about",
 "intro": "the dream's meaning, 110-150 words, two short paragraphs separated by \\n\\n",
 "cases": [ { "title": "a common version of the dream, 2-7 words (e.g. 'A snake biting you')", "text": "what that version often reflects, 45-70 words" } ] (exactly 5),
 "questions": ["3 questions the reader can ask themselves about their own dream"]
} } }`;

const TRANSLATE = (lang: Locale) => `${RULES}
Translate the JSON you are given from English into ${LANGUAGE[lang]}, as a native writer of ${LANGUAGE[lang]} would write it for this site: natural, warm and clear, not word for word.
Keep every key, every id, every array length and the JSON structure exactly; translate only the string values.
"name" is a dictionary headword: the plain noun or phrase in ${LANGUAGE[lang]} (no article unless the language needs one), first letter capital.
"title" is the phrase people type into a search engine for this dream in ${LANGUAGE[lang]}${lang === "tr" ? " (e.g. 'Rüyada yılan görmek', 'Rüyada diş dökülmesi')" : lang === "es" ? " (e.g. 'Soñar con serpientes', 'Soñar que se te caen los dientes')" : lang === "ar" ? " (e.g. 'تفسير حلم الثعبان', 'تفسير حلم سقوط الأسنان')" : lang === "ru" ? " (e.g. 'К чему снится змея', 'К чему снится, что выпадают зубы')" : ""}.
${lang === "tr" ? "Turkish: address the reader as 'sen'." : ""}${lang === "ar" ? "Arabic: Modern Standard Arabic, addressing the reader in a way that suits any gender where you can." : ""}${lang === "ru" ? "Russian: address the reader as 'вы', and avoid gendered past-tense forms for the reader where you can." : ""}${lang === "es" ? "Spanish: neutral Spanish for Spain and Latin America, address the reader as 'tú'." : ""}`;

const goodEntry = (e: unknown): e is Entry => !!e && typeof (e as Entry).name === "string" && !!(e as Entry).name.trim() && typeof (e as Entry).meaning === "string" && (e as Entry).meaning.length > 60;
const goodPage = (p: unknown): p is Page => {
  const x = p as Page;
  return !!x && [x.title, x.lead, x.intro].every((s) => typeof s === "string" && s.trim().length > 0) && Array.isArray(x.cases) && x.cases.length >= 5 && x.cases.every((c) => c?.title?.trim() && c?.text?.trim()) && Array.isArray(x.questions) && x.questions.length === 3 && x.questions.every((q) => typeof q === "string" && q.trim());
};

async function writeTexts() {
  const list = readJson<ListFile | null>(new URL("list.json", DIR), null);
  if (!list) throw new Error("no list.json: run --stage=list first");
  const files = Object.fromEntries(LOCALES.map((l) => [l, readJson<DreamFile>(new URL(`${l}.json`, DIR), { entries: {}, pages: {} })])) as Record<Locale, DreamFile>;
  const save = (l: Locale) => writeJson(new URL(`${l}.json`, DIR), { ui: files[l].ui, entries: files[l].entries, pages: files[l].pages });
  const en = files.en;
  en.ui = DREAM_UI_EN as unknown as Json;

  // English: the dictionary entries in batches of 40, the pages 4 at a time
  const missing = list.symbols.filter((s) => !goodEntry(en.entries[s.id]));
  const pagesMissing = list.featured.filter((id) => !goodPage(en.pages[id]));
  await pool([
    ...chunks(missing, 40).map((part) => async () => {
      const out = await ask(RULES, `Write the entries of a dream dictionary for these dreams (id: headword). Use exactly these ids as keys.\n${part.map((s) => `${s.id}: ${s.en}`).join("\n")}\nShape: ${ENTRY_SHAPE}`);
      for (const s of part) { const e = (out.entries as Json | undefined)?.[s.id]; if (goodEntry(e)) en.entries[s.id] = e; }
      save("en");
      console.log(`en entries ${Object.keys(en.entries).length}/${list.symbols.length}`);
    }),
    ...chunks(pagesMissing, 4).map((part) => async () => {
      const names = Object.fromEntries(list.symbols.map((s) => [s.id, s.en]));
      const out = await ask(RULES, `Write the page of each of these dreams for a dream-meaning website (id: headword). Use exactly these ids as keys.\n${part.map((id) => `${id}: ${names[id]}`).join("\n")}\nShape: ${PAGE_SHAPE}`);
      for (const id of part) { const p = (out.pages as Json | undefined)?.[id]; if (goodPage(p)) en.pages[id] = p; }
      save("en");
      console.log(`en pages ${Object.keys(en.pages).length}/${list.featured.length}`);
    }),
  ], 10);

  // translations: whatever English has that a language lacks
  const only = arg("only") as Locale | undefined;
  const langs = LOCALES.filter((l) => l !== "en" && (!only || only === l));
  const jobs: (() => Promise<void>)[] = [];
  for (const lang of langs) {
    const f = files[lang];
    jobs.push(async () => {
      if (f.ui && JSON.stringify(Object.keys(f.ui)) === JSON.stringify(Object.keys(en.ui!))) return;
      const out = await ask(TRANSLATE(lang), JSON.stringify(en.ui));
      if (Object.keys(en.ui!).every((k) => typeof out[k] === "string")) { f.ui = out; save(lang); console.log(`${lang} ui`); }
    });
    const ids = Object.keys(en.entries).filter((id) => !goodEntry(f.entries[id]));
    for (const part of chunks(ids, 50)) jobs.push(async () => {
      const out = await ask(TRANSLATE(lang), JSON.stringify({ entries: Object.fromEntries(part.map((id) => [id, en.entries[id]])) }));
      for (const id of part) { const e = (out.entries as Json | undefined)?.[id]; if (goodEntry(e)) f.entries[id] = e; }
      save(lang);
      console.log(`${lang} entries ${Object.keys(f.entries).length}/${Object.keys(en.entries).length}`);
    });
    const pids = Object.keys(en.pages).filter((id) => !goodPage(f.pages[id]));
    for (const part of chunks(pids, 4)) jobs.push(async () => {
      const out = await ask(TRANSLATE(lang), JSON.stringify({ pages: Object.fromEntries(part.map((id) => [id, en.pages[id]])) }));
      for (const id of part) { const p = (out.pages as Json | undefined)?.[id]; if (goodPage(p)) f.pages[id] = p; }
      save(lang);
      console.log(`${lang} pages ${Object.keys(f.pages).length}/${Object.keys(en.pages).length}`);
    });
  }
  await pool(jobs, 12);
  for (const l of LOCALES) console.log(l, Object.keys(files[l].entries).length, "entries,", Object.keys(files[l].pages).length, "pages");
}

// ---------------------------------------------------------------- 3. more for the dreams with a page (2026-12-22)
// `--stage=more`: for each dream with a page, the dreams closest to it in subject (list.json → related, shown under
// it), and three more common versions of the dream (cases 6-8: the ones people search for, like being single or
// married, twins, being scared or glad), then those three translated. Whatever is already there is kept.

async function writeMore() {
  const listFile = new URL("list.json", DIR);
  const list = readJson<ListFile | null>(listFile, null);
  if (!list) throw new Error("no list.json");
  const names = Object.fromEntries(list.symbols.map((s) => [s.id, s.en]));
  const all = list.symbols.map((s) => `${s.id}: ${s.en}`).join("\n");
  list.related ??= {};
  const want = list.featured.filter((id) => !(list.related![id]?.length >= 6));
  await pool(chunks(want, 30).map((part) => async () => {
    const out = await ask(RULES, `Here is a dream dictionary (id: headword):\n${all}\n\nFor each of these dreams, choose the 10 entries of the dictionary closest to it in subject, the ones a reader of that dream would most likely want to read next (for Pregnancy: Baby, Giving birth, Breastfeeding, Twins, Newborn baby…), the closest first. Use only ids from the dictionary, never the dream itself.\n${part.map((id) => `${id}: ${names[id]}`).join("\n")}\nShape: { "related": { "<id>": ["id", "id"] } }`);
    for (const id of part) {
      const r = ((out.related as Record<string, string[]> | undefined)?.[id] ?? []).filter((x) => x !== id && names[x]);
      if (r.length) list.related![id] = [...new Set(r)].slice(0, 10);
    }
    writeJson(listFile, list);
    console.log(`related ${Object.keys(list.related!).length}/${list.featured.length}`);
  }), 6);

  const files = Object.fromEntries(LOCALES.map((l) => [l, readJson<DreamFile>(new URL(`${l}.json`, DIR), { entries: {}, pages: {} })])) as Record<Locale, DreamFile>;
  const save = (l: Locale) => writeJson(new URL(`${l}.json`, DIR), { ui: files[l].ui, entries: files[l].entries, pages: files[l].pages });
  const en = files.en;
  const short = Object.keys(en.pages).filter((id) => en.pages[id]!.cases.length < 8);
  await pool(chunks(short, 4).map((part) => async () => {
    const out = await ask(RULES, `Each of these dream pages already explains five versions of the dream. Write three more common versions of each dream, different from those five: the versions people often search for, such as the dreamer being single or married, twins or more than one, the dream with someone else in it, or feeling scared or glad in the dream — whichever fit this dream. Keep the voice of the page.\n${part.map((id) => `${id}: ${en.pages[id]!.title}; already: ${en.pages[id]!.cases.map((c) => c.title).join("; ")}`).join("\n")}\nShape: { "cases": { "<id>": [ { "title": "the version, 2-7 words", "text": "what it often reflects, 45-70 words" } ] } } (exactly 3 for each id)`);
    for (const id of part) {
      const c = (out.cases as Record<string, { title: string; text: string }[]> | undefined)?.[id];
      if (Array.isArray(c) && c.length === 3 && c.every((x) => x?.title?.trim() && x?.text?.trim())) en.pages[id]!.cases = [...en.pages[id]!.cases.slice(0, 5), ...c];
    }
    save("en");
    console.log(`en cases ${Object.values(en.pages).filter((p) => p.cases.length >= 8).length}/${Object.keys(en.pages).length}`);
  }), 10);

  const jobs: (() => Promise<void>)[] = [];
  for (const lang of LOCALES.filter((l) => l !== "en")) {
    const f = files[lang];
    const ids = Object.keys(en.pages).filter((id) => en.pages[id]!.cases.length >= 8 && f.pages[id] && f.pages[id]!.cases.length < 8);
    for (const part of chunks(ids, 8)) jobs.push(async () => {
      const out = await ask(TRANSLATE(lang), JSON.stringify({ cases: Object.fromEntries(part.map((id) => [id, en.pages[id]!.cases.slice(5)])) }) + "\nEach list holds versions of the dream named by its id; write each title the way dream pages in this language head such versions.");
      for (const id of part) {
        const c = (out.cases as Record<string, { title: string; text: string }[]> | undefined)?.[id];
        if (Array.isArray(c) && c.length === 3 && c.every((x) => x?.title?.trim() && x?.text?.trim())) f.pages[id]!.cases = [...f.pages[id]!.cases.slice(0, 5), ...c];
      }
      save(lang);
      console.log(`${lang} cases ${Object.values(f.pages).filter((p) => p.cases.length >= 8).length}`);
    });
  }
  await pool(jobs, 12);
  list.updated = new Date().toISOString().slice(0, 10);
  writeJson(listFile, list);
}

(arg("stage") === "list" ? makeList() : arg("stage") === "more" ? writeMore() : writeTexts()).catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
