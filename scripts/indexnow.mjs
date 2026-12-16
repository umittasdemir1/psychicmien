// Tells IndexNow search engines (Bing, which also feeds ChatGPT search and Copilot, Yandex, Seznam, Naver, ...) which
// pages just changed, so they crawl them again soon. Runs at the end of .github/workflows/deploy.yml, after the deploy.
//
//   node scripts/indexnow.mjs [pattern ...]
//
// Sends every URL in dist/sitemap-0.xml whose path matches one of the regular expressions (all URLs when none is
// given). The key is public by design: IndexNow checks it against https://wizyclub.com/<key>.txt (public/).
// Never fails the deploy: errors are printed and the script exits 0.
import { readFile } from "node:fs/promises";

const KEY = "b58213d1ba4c67d725bf645799e87a8d";
const HOST = "wizyclub.com";

try {
  const xml = await readFile(new URL("../dist/sitemap-0.xml", import.meta.url), "utf8");
  const all = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const patterns = process.argv.slice(2).map((p) => new RegExp(p));
  const urls = patterns.length ? all.filter((u) => patterns.some((re) => re.test(new URL(u).pathname))) : all;
  if (!urls.length) {
    console.log("IndexNow: nothing to send");
  } else {
    const res = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: urls.slice(0, 10000) }),
      signal: AbortSignal.timeout(30_000),
    });
    console.log(`IndexNow: ${urls.length} URLs, HTTP ${res.status}`);
  }
} catch (e) {
  console.error(`IndexNow skipped: ${e instanceof Error ? e.message : e}`);
}
