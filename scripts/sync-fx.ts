/**
 * Writes the day's exchange rates (1 USD → each currency in src/lib/currency.ts) to src/data/fx/rates.json, for the
 * menu's currency choice. Source: the free, keyless currency-api (github.com/fawazahmed0/exchange-api), with its
 * mirror as a fallback. Runs in GitHub Actions with the Etsy sync; the file is rewritten only when a rate changed.
 */
import { readFile, writeFile } from "node:fs/promises";
import { CURRENCY_CODES } from "../src/lib/currency.ts";

const OUT = new URL("../src/data/fx/rates.json", import.meta.url);
const SOURCES = [
  "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json",
  "https://latest.currency-api.pages.dev/v1/currencies/usd.json",
];

async function fetchRates(): Promise<{ date: string; usd: Record<string, number> }> {
  let last: unknown;
  for (const url of SOURCES) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

const { date, usd } = await fetchRates();
const rates: Record<string, number> = {};
for (const code of CURRENCY_CODES) {
  const r = code === "USD" ? 1 : usd[code.toLowerCase()];
  if (!(typeof r === "number" && r > 0)) throw new Error(`No rate for ${code}`);
  rates[code] = Number(r.toPrecision(6));
}
const json = `${JSON.stringify({ date, base: "USD", rates }, null, 2)}\n`;
const old = await readFile(OUT, "utf8").catch(() => "");
if (old === json) console.log("Rates unchanged");
else {
  await writeFile(OUT, json);
  console.log(`Rates for ${date} written`);
}
