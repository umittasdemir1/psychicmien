// Tells IndexNow search engines (Bing, which also feeds ChatGPT search and Copilot, Yandex, Seznam, Naver, ...) which
// pages just changed, so they crawl them again soon. Runs at the end of .github/workflows/deploy.yml, after the deploy.
//
//   node scripts/indexnow.mjs [pattern ...]
//
// Sends every URL in dist/sitemap-0.xml whose path matches one of the regular expressions (all URLs when none is
// given). The key is public by design: IndexNow checks it against https://wizyclub.com/<key>.txt (public/).
// Never fails the deploy: errors are printed and the script exits 0.
import { readFile } from "node:fs/promises";

const KEY = "9f3d69fed40de67c35c5500c99fa55c6";
const HOST = "wizyclub.com";

try {
  const xml = await readFile(new URL("../dist/sitemap-0.xml", import.meta.url), "utf8");
  const all = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const patterns = process.argv.slice(2).map((p) => new RegExp(p));
  const urls = patterns.length ? all.filter((u) => patterns.some((re) => re.test(new URL(u).pathname))) : all;
  if (!urls.length) {
    console.log("IndexNow: nothing to send");
  } else {
    // Each engine is told by itself: they answer for themselves (Bing refused the first key while Yandex took it).
    await Promise.all(["www.bing.com", "yandex.com"].map(async (engine) => {
      try {
        const res = await fetch(`https://${engine}/indexnow`, {
          method: "POST",
          headers: { "content-type": "application/json; charset=utf-8" },
          body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: urls.slice(0, 10000) }),
          signal: AbortSignal.timeout(30_000),
        });
        const line = `IndexNow, ${engine}: ${urls.length} URLs, HTTP ${res.status}`;
        // "::warning::" shows on the run's page in GitHub, so a refusal does not go unseen
        console.log(res.ok ? line : `::warning::${line} ${(await res.text()).slice(0, 200)}`);
      } catch (e) {
        console.log(`::warning::IndexNow, ${engine}: ${e instanceof Error ? e.message : e}`);
      }
    }));
  }
} catch (e) {
  console.error(`IndexNow skipped: ${e instanceof Error ? e.message : e}`);
}
