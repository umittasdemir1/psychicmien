// The phone pictures in the "Install the app" card (AppCard.astro), taken from the built site in every language:
//   npm run build, serve dist/, then: PLAYWRIGHT=<path to playwright-core/index.js> CHROME=<browser> node scripts/make-app-shots.mjs http://localhost:4599
// → src/assets/app/{lang}-{1..4}.webp. No page with a price or the sale's bar, so they do not go out of date.
import { mkdir } from "node:fs/promises";
import sharp from "sharp";
const { chromium } = (await import(process.env.PLAYWRIGHT)).default;
const site = process.argv[2];
const PAGES = ["", "horoscope/", "tarot-cards/the-star/", "dream-meanings/"];
await mkdir("src/assets/app", { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ["--no-sandbox"] });
await Promise.all(["en", "es", "tr", "ar", "ru"].map(async (lang) => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: "light", reducedMotion: "reduce" })).newPage();
  for (const [i, path] of PAGES.entries()) {
    const res = await page.goto(`${site}/${lang}/${path}`);
    if (!res.ok()) throw new Error(`${lang}/${path}: ${res.status()}`);
    await page.addStyleTag({ content: ".announcement, [class^='dream-'], .app-card, .type-date { display: none !important }" });
    await page.evaluate(() => dispatchEvent(new Event("resize")));
    await page.waitForTimeout(900);
    await sharp(await page.screenshot()).resize(480).webp({ quality: 82 }).toFile(`src/assets/app/${lang}-${i + 1}.webp`);
  }
}));
await browser.close();
