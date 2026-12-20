/**
 * Keeps the hashed files of earlier deploys (dist/_astro/) for 14 days, so a page a browser kept from before a deploy
 * still finds its stylesheet and scripts. Without it, a phone that restored a tab from its cache got the old HTML,
 * whose Base.<old hash>.css no longer existed: the page showed without any style (2026-12-21).
 *
 * Runs in deploy.yml after the build, before `wrangler deploy`:
 *   node scripts/keep-old-assets.mjs <cache dir>
 * The cache dir (actions/cache) holds the files of earlier deploys and stamps.json (file → first deployed, epoch ms).
 * 1. Files from the cache younger than 14 days that the new build lacks are copied into dist/_astro.
 * 2. The stylesheets and scripts the live site names now are fetched too (covers a missing cache).
 * 3. The cache is rewritten from dist/_astro, each file keeping its first stamp.
 * Never fails the deploy: on any error it only logs.
 */
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";

const KEEP_MS = 14 * 24 * 3600 * 1000;
const SITE = "https://wizyclub.com";
const LIVE_PAGES = ["/en/", "/tr/", "/en/readings/"];
const dist = "dist/_astro";
const cache = process.argv[2];
if (!cache) throw new Error("usage: keep-old-assets.mjs <cache dir>");
const cached = join(cache, "_astro");
const now = Date.now();

const stamps = await readFile(join(cache, "stamps.json"), "utf8").then(JSON.parse, () => ({}));
let kept = 0, fetched = 0;

try {
  if (existsSync(cached)) {
    for (const name of await readdir(cached)) {
      const t = stamps[name];
      if (!t || now - t > KEEP_MS || existsSync(join(dist, name))) continue;
      await copyFile(join(cached, name), join(dist, name));
      kept++;
    }
  }
} catch (e) { console.warn("cache copy:", e.message); }

for (const page of LIVE_PAGES) {
  try {
    const html = await (await fetch(SITE + page)).text();
    for (const [, name] of html.matchAll(/\/_astro\/([\w.-]+\.(?:css|js))/g)) {
      if (existsSync(join(dist, name))) continue;
      const res = await fetch(`${SITE}/_astro/${name}`);
      if (!res.ok) continue;
      await writeFile(join(dist, name), Buffer.from(await res.arrayBuffer()));
      stamps[name] ??= now;
      fetched++;
    }
  } catch (e) { console.warn(`live ${page}:`, e.message); }
}

try {
  await rm(cache, { recursive: true, force: true });
  await mkdir(cached, { recursive: true });
  const next = {};
  for (const name of (await readdir(dist, { withFileTypes: true })).filter((d) => d.isFile()).map((d) => d.name)) {
    await copyFile(join(dist, name), join(cached, name));
    next[name] = stamps[name] ?? now;
  }
  await writeFile(join(cache, "stamps.json"), JSON.stringify(next));
} catch (e) { console.warn("cache write:", e.message); }

console.log(`Old assets kept: ${kept} from earlier deploys, ${fetched} from the live site.`);
