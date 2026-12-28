import { defineConfig, fontProviders } from "astro/config";
import sitemap from "@astrojs/sitemap";
import { DEFAULT_LOCALE, LOCALES } from "./src/i18n/locales";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

// The readings as the build reads them (scripts/sync-products.ts → src/data/shop/products.json).
type Reading = { id: number; slug: string; pastSlugs?: string[]; oldIds?: number[]; texts?: Record<string, unknown> };
const readings = (() => {
  try { return (JSON.parse(readFileSync(new URL("./src/data/shop/products.json", import.meta.url), "utf8")) as { listings?: Reading[] }).listings ?? []; }
  catch { return [] as Reading[]; }
})();

// Reading pages that have a translation, as "lang:code" (scripts/translate-products.ts).
const translated = new Set(readings.flatMap((e) => Object.keys(e.texts ?? {}).map((l) => `${l}:${e.id}`)));

// Every address a reading's page had or may be asked by, sent on for good (301) to /{lang}/readings/{slug}-{code}/:
// the Etsy listing id it was known by before its code (2026-12-22), its bare code, and its slugs before a rename.
// Written as dist/_redirects, which Cloudflare's static assets apply before anything else (no Worker code).
const readingRedirects = () =>
  LOCALES.flatMap((lang) => readings.flatMap((r) => {
    const to = `/${lang}/readings/${r.slug}-${r.id}/`;
    const from = [...(r.oldIds ?? []).map(String), String(r.id), ...(r.pastSlugs ?? []).map((s) => `${s}-${r.id}`)];
    return from.flatMap((f) => [`/${lang}/readings/${f} ${to} 301`, `/${lang}/readings/${f}/ ${to} 301`]);
  }));

// Short addresses for our social profiles, which show a link whole: /ig is the site, with the words that say where the
// visit came from (src/scripts/site/source.js). 302, so where they lead can change.
const shortLinks = ["/ig", "/ig/"].map((from) => `${from} /?utm_source=instagram&utm_medium=bio 302`);

// Legal pages that have their own text, as "lang:page" (src/content/legal/{lang}/{page}.md); the others show the
// English text, noindex, so they stay out of the sitemap.
const legalTexts = (() => {
  try {
    return new Set(readdirSync(new URL("./src/content/legal/", import.meta.url)).flatMap((l) =>
      readdirSync(new URL(`./src/content/legal/${l}/`, import.meta.url)).map((f) => `${l}:${f.replace(/\.md$/, "")}`)));
  } catch { return new Set<string>(); }
})();

// When the current horoscopes' day began, in Türkiye (sitemap lastmod of the sign pages; the file also holds the next day).
const horoscopeDay = (() => {
  try {
    const { days } = JSON.parse(readFileSync(new URL("./src/data/horoscopes/daily.json", import.meta.url), "utf8")) as { days: { date: string }[] };
    const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(new Date());
    const day = days.map((d) => d.date).filter((d) => d <= today).sort().at(-1);
    return day ? `${day}T00:00:00+03:00` : undefined;
  }
  catch { return undefined; }
})();

// The day the dream pages were last rewritten (src/data/dreams/list.json "updated", also shown on each page).
const dreamsDay = (() => {
  try { return JSON.parse(readFileSync(new URL("./src/data/dreams/list.json", import.meta.url), "utf8")).updated ?? undefined; }
  catch { return undefined; }
})();

// The dev server is slow to serve fonts (many unbundled files, often through a tunnel), so "optional" would leave it
// on the fallback font; use "swap" there so what you see locally matches the live site.
const fontDisplay = process.argv.includes("dev") ? "swap" : "optional";

// The site is fully static: every page is built ahead of time and served from Cloudflare as static assets.
// Data that changes (Etsy listings, horoscopes) is written to src/data/ by the GitHub Actions jobs, which commit it
// and then deploy (.github/workflows/deploy.yml). Nothing here depends on the host.
export default defineConfig({
  site: process.env.SITE_URL ?? "https://wizyclub.com",
  output: "static",
  // Commissioner for the site and Inter for the menu, downloaded at build time and served from the site itself: no request to Google from the visitor.
  // Commissioner has no Arabic, so the Arabic pages add Google Sans for Arabic letters.
  fonts: [
    {
      provider: fontProviders.google(),
      name: "Commissioner",
      cssVariable: "--font-sans",
      weights: ["300 800"],
      styles: ["normal"],
      subsets: ["latin", "latin-ext", "cyrillic"],
      // FLAR (flair) 0 = plain sans for text, 100 = flared, serif-like ends for headings: one file, two voices.
      options: { experimental: { variableAxis: { FLAR: [["0", "100"]] } } },
      // "optional": no swap after the page is drawn, so no flicker. The files are preloaded and small, so they are
      // almost always ready in time; if one is late, that one page view keeps the fallback and the next uses it.
      display: fontDisplay,
      fallbacks: ["system-ui", "sans-serif"],
    },
    {
      // Commissioner's own "?" reads oddly (flat stem, sharp hook), so "?" and "¿" come from Figtree (OFL, licence next
      // to the file). The file holds only those two characters, with Figtree's weight axis: 1.3 KB, preloaded.
      // It is first in --font-body and, through unicode-range, the browser uses it for nothing else.
      provider: fontProviders.local(),
      name: "Question Mark",
      cssVariable: "--font-question",
      options: {
        variants: [
          {
            src: ["./src/assets/fonts/figtree-question.woff2"],
            weight: "300 900",
            style: "normal",
            unicodeRange: ["U+003F", "U+00BF"],
            display: fontDisplay,
          },
        ],
      },
      fallbacks: [],
      optimizedFallbacks: false,
    },
    {
      // The menu's font (as in solimbic's menu). The menu is closed when the page opens, so nothing is preloaded: the
      // files are fetched once the page has loaded (Base.astro) and "swap" shows them as soon as they arrive.
      provider: fontProviders.google(),
      name: "Inter",
      cssVariable: "--font-menu",
      weights: ["400 600"],
      styles: ["normal"],
      subsets: ["latin", "latin-ext", "cyrillic"],
      display: "swap",
      fallbacks: ["system-ui", "sans-serif"],
    },
    {
      // Arabic letters only, loaded only on the Arabic pages; Latin text there stays in Commissioner.
      provider: fontProviders.google(),
      name: "Google Sans",
      cssVariable: "--font-arabic",
      weights: ["400 700"],
      styles: ["normal"],
      subsets: ["arabic"],
      display: fontDisplay,
      fallbacks: [],
      optimizedFallbacks: false,
    },
  ],
  trailingSlash: "ignore",
  // Dev server only: allow the GitHub Codespaces forwarded address.
  server: { allowedHosts: [".app.github.dev"] },
  i18n: {
    locales: [...LOCALES],
    defaultLocale: DEFAULT_LOCALE,
    routing: { prefixDefaultLocale: true, redirectToDefaultLocale: false },
  },
  integrations: [
    {
      name: "reading-redirects",
      hooks: {
        "astro:build:done": ({ dir }) => {
          const lines = [...shortLinks, ...readingRedirects()];
          if (lines.length > 2000) throw new Error(`_redirects: ${lines.length} rules, Cloudflare takes 2000`);
          writeFileSync(new URL("_redirects", dir), `${lines.join("\n")}\n`);
        },
      },
    },
    sitemap({
      // The root URL only picks a language in the browser (noindex), so it stays out of the sitemap.
      // So do reading pages not yet translated into their language (noindex, see src/pages/[lang]/readings/[reading].astro).
      filter: (page) => {
        const path = new URL(page).pathname;
        const m = path.match(/^\/([a-z]{2})\/readings\/[a-z0-9-]+-(\d+)\/?$/);
        const legal = path.match(/^\/([a-z]{2})\/(privacy|terms|disclaimer|refunds)\/?$/);
        if (/^\/([a-z]{2}\/)?checkout\//.test(path)) return false; // checkout and thank-you pages: noindex
        if (/^\/[a-z]{2}\/(orders|newsletter|membership\/pay)\//.test(path)) return false; // noindex too
        return path !== "/" && !(m && m[1] !== "en" && !translated.has(`${m[1]}:${m[2]}`)) && !(legal && !legalTexts.has(`${legal[1]}:${legal[2]}`));
      },
      // The horoscope pages change every day: tell crawlers when. So do the dream pages, rewritten on a known day. Other pages get no lastmod rather than a made-up one.
      serialize(item) {
        if (/\/horoscope\/[a-z]+\/(tomorrow\/)?$/.test(new URL(item.url).pathname) && horoscopeDay) item.lastmod = horoscopeDay;
        if (/\/dream-meanings\//.test(new URL(item.url).pathname) && dreamsDay) item.lastmod = dreamsDay;
        // a dream letter's page is no translation of the same letter elsewhere
        if (/\/dream-meanings\/.\/$/u.test(decodeURI(new URL(item.url).pathname))) item.links = undefined;
        return item;
      },
      i18n: {
        defaultLocale: DEFAULT_LOCALE,
        locales: Object.fromEntries(LOCALES.map((l) => [l, l])),
      },
    }),
  ],
});
