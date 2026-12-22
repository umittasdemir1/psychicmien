/**
 * What visitors open most, for the footer's popular links: the page views of the last 28 days that Cloudflare Web
 * Analytics already counts (no cookies, real browsers only), read per language, into src/data/popular.json. Only the
 * order is written, never the numbers. Looked at once a day; the file changes only when an order does.
 *
 * A page counts double in its own language, so each language has its own list while quiet ones lean on the others. The
 * panel's order gives readings a small head start, which real views soon outweigh. src/lib/popular.ts fills short lists.
 *
 * Without CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID, or when the views cannot be read, the file on disk stays.
 */
import { readFile, writeFile } from "node:fs/promises";

const OUT = new URL("../src/data/popular.json", import.meta.url);
const LANGS = ["en", "es", "tr", "ar", "ru"] as const;
const DAYS = 28;
/** Fewer views than this say nothing yet (Cloudflare counts a sample, in steps of about ten). */
const LEAST = 20;
const HEAD_START = 60;
const KEEP = 12;

const json = async <T>(path: string) => JSON.parse(await readFile(new URL(path, import.meta.url), "utf8")) as T;
type Lists = { readings: number[]; signs: string[]; explore: string[] };

async function views(token: string, account: string): Promise<[string, number][]> {
  const until = new Date(), since = new Date(until.getTime() - DAYS * 86_400_000);
  const query = `query ($account: string!, $since: Time!, $until: Time!) { viewer { accounts(filter: { accountTag: $account }) {
    rumPageloadEventsAdaptiveGroups(limit: 5000, filter: { datetime_geq: $since, datetime_leq: $until, requestHost: "wizyclub.com", bot: 0 }, orderBy: [count_DESC]) {
      count dimensions { requestPath } } } } }`;
  const res = await fetch("https://api.cloudflare.com/client/v4/graphql", {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ query, variables: { account, since: since.toISOString(), until: until.toISOString() } }),
    signal: AbortSignal.timeout(30_000),
  });
  const body = (await res.json()) as {
    data?: { viewer?: { accounts?: { rumPageloadEventsAdaptiveGroups?: { count: number; dimensions: { requestPath: string } }[] }[] } };
    errors?: { message: string }[] | null;
  };
  const rows = body.data?.viewer?.accounts?.[0]?.rumPageloadEventsAdaptiveGroups;
  if (!res.ok || body.errors?.length || !rows) throw new Error(`Web Analytics: HTTP ${res.status} ${body.errors?.[0]?.message ?? ""}`);
  return rows.map((r) => [r.dimensions.requestPath, r.count]);
}

async function main() {
  const token = process.env.CLOUDFLARE_API_TOKEN?.trim(), account = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  if (!token || !account) return console.log("No Cloudflare keys: the popular links on disk stay");
  const today = new Date().toISOString().slice(0, 10);
  const old = await json<{ made: string; langs: Record<string, Lists> }>("../src/data/popular.json").catch(() => null);
  if (old?.made === today) return console.log("Popular links already looked at today");

  const { listings } = await json<{ listings: { id: number; oldIds: number[] }[] }>("../src/data/shop/products.json");
  const codeOf = new Map(listings.flatMap((l) => [l.id, ...l.oldIds].map((id) => [id, l.id] as const)));
  const counts = { readings: new Map<string, Map<string, number>>(), signs: new Map<string, Map<string, number>>(), explore: new Map<string, Map<string, number>>() };
  for (const [path, n] of await views(token, account)) {
    const m = path.match(/^\/(en|es|tr|ar|ru)\/(.+?)\/?$/);
    if (!m) continue;
    const [, lang, page] = m as unknown as [string, string, string];
    const reading = page.match(/^readings\/(?:[a-z0-9-]*-)?(\d+)$/);
    const code = reading && codeOf.get(Number(reading[1]));
    const sign = page.match(/^horoscope\/([a-z]+)$/);
    const [list, key] = code ? ["readings", String(code)] as const
      : sign ? ["signs", sign[1]!] as const
      : /^(free-tarot|which-reading|(tarot-cards|coffee-reading|dream-meanings)(\/[a-z0-9-]+)?)$/.test(page) ? ["explore", page] as const
      : [null, ""] as const;
    if (!list) continue;
    const of = counts[list].get(key) ?? new Map<string, number>();
    counts[list].set(key, of.set(lang, (of.get(lang) ?? 0) + n));
  }
  const ranked = (list: keyof typeof counts, lang: string, start: (key: string) => number = () => 0, keys = [...counts[list].keys()]) =>
    keys
      .map((key) => {
        const of = counts[list].get(key);
        const all = of ? [...of.values()].reduce((a, b) => a + b, 0) : 0;
        return [key, all + (of?.get(lang) ?? 0) + start(key), all] as const;
      })
      .filter(([key, , all]) => all >= LEAST || start(key) > 0)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, KEEP)
      .map(([key]) => key);
  const place = new Map(listings.map((l, i) => [String(l.id), i]));
  const langs = Object.fromEntries(LANGS.map((lang) => [lang, {
    readings: ranked("readings", lang, (k) => HEAD_START * (1 - place.get(k)! / listings.length), [...place.keys()]).map(Number),
    signs: ranked("signs", lang),
    explore: ranked("explore", lang),
  }]));
  if (JSON.stringify(langs) === JSON.stringify(old?.langs)) return console.log("Popular links unchanged");
  await writeFile(OUT, JSON.stringify({ made: today, langs }, null, 1) + "\n");
  console.log("Popular links written:", JSON.stringify(langs.tr));
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
