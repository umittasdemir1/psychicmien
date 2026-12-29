/**
 * The cities of the rising sign calculator → src/data/cities.json: name, country, place, time zone, and the name in es, tr, ar and
 * ru where it differs, and the region where two cities of a country share a name. Made once (2026-12-29) from GeoNames (geonames.org, CC BY 4.0; named in the file the site serves, src/lib/cities.ts): cities15000,
 * alternateNamesV2, unpacked, and admin1CodesASCII. Cities of 30,000 people and more, in Türkiye of 15,000. Run again only for newer data:
 *   node scripts/make-cities.mjs <cities15000.txt> <alternateNamesV2.txt> <admin1CodesASCII.txt>
 */
import { createReadStream, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";

const [cities, names, regions] = process.argv.slice(2);
const LANGS = ["es", "tr", "ar", "ru"];
const rows = readFileSync(cities, "utf8").trim().split("\n").map((l) => l.split("\t"))
  // sections of a city (PPLX) and places that are gone are not places people are born "in"
  .filter((c) => !["PPLX", "PPLH", "PPLQ", "PPLW"].includes(c[7]) && +c[14] >= (c[8] === "TR" ? 15000 : 30000) && c[17])
  .sort((a, b) => b[14] - a[14]);
const wanted = new Map(rows.map((c) => [c[0], {}]));

for await (const line of createInterface({ input: createReadStream(names, "utf8"), crlfDelay: Infinity })) {
  const [, id, lang, name, preferred, short, colloquial, historic] = line.split("\t");
  const has = wanted.get(id);
  if (!has || !(lang === "en" || LANGS.includes(lang)) || colloquial === "1" || historic === "1") continue;
  const rank = preferred === "1" ? 2 : short === "1" ? 0 : 1;
  if (!has[lang] || rank > has[lang][1]) has[lang] = [name, rank];
}

const zones = [...new Set(rows.map((c) => c[17]))].sort();
const region = new Map(readFileSync(regions, "utf8").trim().split("\n").map((l) => l.split("\t")).map(([code, name]) => [code, name]));
const out = rows.map((c) => {
  const has = wanted.get(c[0]), name = has.en?.[1] === 2 ? has.en[0] : c[1];
  const own = Object.fromEntries(LANGS.flatMap((l) => (has[l] && has[l][0] !== name ? [[l, has[l][0]]] : [])));
  return [name, c[8], +(+c[4]).toFixed(2), +(+c[5]).toFixed(2), zones.indexOf(c[17]), Object.keys(own).length ? own : 0, region.get(`${c[8]}.${c[10]}`)];
});
const count = new Map();
for (const r of out) count.set(`${r[0]}|${r[1]}`, (count.get(`${r[0]}|${r[1]}`) ?? 0) + 1);
for (const r of out) if (count.get(`${r[0]}|${r[1]}`) < 2 || !r[6]) r.length = 6;
writeFileSync(new URL("../src/data/cities.json", import.meta.url), `{"zones":${JSON.stringify(zones)},\n"cities":[\n${out.map((r) => JSON.stringify(r)).join(",\n")}\n]}\n`);
console.log(out.length, "cities,", zones.length, "zones;", LANGS.map((l) => `${l} ${out.filter((r) => r[5][l]).length}`).join(", "));
