/**
 * The tool for writing the dream dictionary's texts by hand (how and from what: ruyalar.md in the root).
 *
 *   node scripts/dreams.mjs next [n]          the next dreams still to be written, with their names in the five languages
 *   node scripts/dreams.mjs look <en> <ar>…   what the old books say: an English headword, then Arabic words (- for none)
 *   node scripts/dreams.mjs check <file>      checks a file of texts, saves nothing
 *   node scripts/dreams.mjs save <file>       checks it, then puts the texts into src/data/dreams/ and marks them written
 *
 * A file of texts: "@id" on a line of its own, then a line per language: "tr …", "en …", "es …", "ar …", "ru …".
 * The books are out of copyright and are read only for what a dream means; no sentence is taken from them. They are
 * downloaded once into node_modules/.cache/dreams (git-ignored).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const DIR = new URL("../src/data/dreams/", import.meta.url);
const CACHE = new URL("../node_modules/.cache/dreams/", import.meta.url);
const LANGS = ["tr", "en", "es", "ar", "ru"];
const OPENITI = "https://raw.githubusercontent.com/OpenITI";
const BOOKS = {
  miller: "https://www.gutenberg.org/cache/epub/926/pg926.txt",
  sirin: `${OPENITI}/0125AH/master/data/0110IbnSirin/0110IbnSirin.MuntakhabKalamFiTafsirAhlam/0110IbnSirin.MuntakhabKalamFiTafsirAhlam.Shamela0021615-ara1`,
  shahin: `${OPENITI}/0875AH/master/data/0873IbnShahinZahiri/0873IbnShahinZahiri.Isharat/0873IbnShahinZahiri.Isharat.Shamela0009968-ara1`,
};
/** Words that soften or explain away; a text says what the dream means. */
const HEDGES = {
  tr: /(yansıt|düşündür|hatırlat|göster|ol)abilir|(yansıt|düşündür|göster|et)ebilir|belki|sanki|bilinçalt|(?<!\p{L})(sen|sana|senin)(?!\p{L})/iu,
  en: /\b(may|might|perhaps|maybe|could|suggests?|reflects?|you|your|subconscious|as if)\b/i,
  es: /(?<!\p{L})(puede|podría|quizás?|tal vez|acaso|refleja|sugiere|tú|tus?|subconsciente)(?!\p{L})/iu,
  ar: /ربما|لعلّ?ه|كأنك|مشاعرك|اللاوعي/,
  ru: /(?<!\p{L})(возможно|может быть|вероятно|вы|вам|ваш\p{L}*|подсознани\p{L}*|словно)(?!\p{L})/iu,
};

const json = (name) => JSON.parse(readFileSync(new URL(name, DIR), "utf8"));
const write = (name, data) => writeFileSync(new URL(name, DIR), `${JSON.stringify(data, null, 1)}\n`);
const list = json("list.json");
const files = Object.fromEntries(LANGS.map((l) => [l, json(`${l}.json`)]));
const written = new Set(list.written ?? []);
const paged = new Set(list.featured);
const short = list.symbols.filter((s) => !paged.has(s.id));

async function book(name) {
  const file = new URL(`${name}.txt`, CACHE);
  if (!existsSync(file)) {
    const res = await fetch(BOOKS[name]);
    if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
    mkdirSync(CACHE, { recursive: true });
    writeFileSync(file, await res.text());
  }
  return readFileSync(file, "utf8");
}

async function look([english, ...arabic]) {
  if (english && english !== "-") {
    const parts = (await book("miller")).replace(/\r/g, "").split(/\n\s*\n+_([^_\n]+)_\.\s*(?:\[\d+\])?/);
    for (let i = 1; i < parts.length; i += 2) {
      const word = parts[i].trim().toLowerCase();
      if ([english, `${english}s`, `${english}es`].includes(word)) console.log(`[en ${word}] ${parts[i + 1].replace(/\s+/g, " ").trim().slice(0, 600)}`);
    }
  }
  const size = 500;
  for (const word of arabic) for (const name of ["shahin", "sirin"]) {
    const text = (await book(name)).split("#META#Header#End#").pop()
      .replace(/\n~~/g, " ").replace(/PageV\d+P\d+|ms\d+|[\u064b-\u0652¶#]/g, "").replace(/\s+/g, " ");
    const at = [...text.matchAll(new RegExp(word, "g"))].map((m) => m.index);
    // The passage about a thing is where its name comes most often, or right after "وأما" ("as for …").
    const score = (p) => at.filter((q) => q >= p && q < p + size).length + (/وأما $/.test(text.slice(Math.max(0, p - 5), p)) ? 3 : 0);
    const best = at.sort((a, b) => score(b) - score(a))[0];
    console.log(`[${name} ${word}] ${best === undefined ? "-" : text.slice(Math.max(0, best - 10), best + size)}`);
  }
}

function read(file) {
  const texts = {};
  let id;
  for (const line of readFileSync(file, "utf8").split("\n").map((l) => l.trim()).filter(Boolean)) {
    if (line.startsWith("@")) { id = line.slice(1); if (texts[id]) throw new Error(`${id} twice`); texts[id] = {}; }
    else texts[id][line.slice(0, 2)] = line.slice(3);
  }
  return texts;
}

function check(texts) {
  const wrong = [];
  const known = new Set(short.map((s) => s.id));
  for (const [id, byLang] of Object.entries(texts)) {
    if (!known.has(id)) wrong.push(`${id}: not one of the short dreams`);
    for (const lang of LANGS) {
      const text = byLang[lang];
      if (!text) { wrong.push(`${id} ${lang}: missing`); continue; }
      const hedge = text.match(HEDGES[lang]);
      if (hedge) wrong.push(`${id} ${lang}: "${hedge[0]}"`);
      // Arabic writes no short vowels, so it runs shorter.
      if (text.length < (lang === "ar" ? 230 : 250) || text.length > 560) wrong.push(`${id} ${lang}: ${text.length} characters`);
      if (/["“”«»()[\]!?—–]/.test(text)) wrong.push(`${id} ${lang}: mark`);
      const sentences = text.split(/\.(?:\s|$)/).filter(Boolean).length;
      if (sentences < 3 || sentences > 5) wrong.push(`${id} ${lang}: ${sentences} sentences`);
    }
  }
  return wrong;
}

const [command, ...args] = process.argv.slice(2);
if (command === "next") {
  const left = short.filter((s) => !written.has(s.id));
  console.log(`${written.size} written, ${left.length} left`);
  for (const s of left.slice(0, Number(args[0] ?? 50))) console.log(`${s.id}: ${LANGS.map((l) => files[l].entries[s.id].name).join(" | ")}`);
} else if (command === "look") await look(args);
else if (command === "check" || command === "save") {
  const texts = read(args[0]);
  const wrong = check(texts);
  console.log(wrong.join("\n") || `${Object.keys(texts).length} dreams, nothing wrong`);
  if (command === "save") {
    if (wrong.length) process.exit(1);
    for (const lang of LANGS) {
      for (const id of Object.keys(texts)) files[lang].entries[id].meaning = texts[id][lang];
      write(`${lang}.json`, files[lang]);
    }
    for (const id of Object.keys(texts)) written.add(id);
    list.written = [...written];
    list.updated = new Date().toISOString().slice(0, 10);
    write("list.json", list);
    console.log(`${written.size} written, ${short.length - written.size} left`);
  }
} else { console.error("next | look | check | save"); process.exit(1); }
