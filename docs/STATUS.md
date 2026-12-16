# Status and decisions

Last updated: 2026-12-15. Full research report (competitors, revenue, design direction):
https://claude.ai/artifact/EF9jGMtfvcFeKNiBAVk4TL

## Decisions

| Topic | Decision |
| --- | --- |
| Goal | Bring outside traffic to the PsychicMien Etsy shop. Etsy visits fell from 23,762 (2023) to ~700 (2026) while conversion stayed 4–7 %. |
| Brand | WizyClub (platform); PsychicMien stays the Etsy shop / reader name and should be shown, not hidden. Name lives in `src/config/site.ts`. |
| Framework | Astro 7, fully static. Old Next.js + Supabase app, admin panel and AdSense removed. |
| Languages | English (default), Spanish, Turkish, Arabic (RTL), Russian. Multilingual is a priority. |
| Hosting | Cloudflare Workers, static assets only, same account as the private panel. Live on https://wizyclub.com (domain bought 2026-12-15 via Cloudflare). Deployed from GitHub Actions. Netlify dropped. |
| Etsy data | GitHub Actions every 6 h, public API-key-only endpoints. Never the panel's OAuth token. |
| Horoscopes | Fully AI (OpenAI), daily, English then translated. No manual approval. |
| Revenue | Etsy readings via Share & Save (not the Etsy affiliate program), live-psychic affiliates (Kasamba, Keen, Psychic Source) later, email list later. |

## State

- Live on https://wizyclub.com with the first full design (2026-12-15): home (hero, popular readings,
  real reviews, Meet Mien, signs, FAQ), readings with category filter and header search (?q=), horoscope index and 12 sign pages, × 5 languages.
  Fonts: Commissioner everywhere (FLAR axis: 100 for headings, 0 for text), plus Google Sans for Arabic letters on the Arabic pages; fetched at build time and self-hosted; tarot art in `src/assets/`.
- Menu after solimbic's (Inter): account card (no accounts yet), favorites and watchlist (kept in the browser),
  light/dark theme (follows the device until chosen), pages, and language and currency (daily rates, `scripts/sync-fx.ts`).
- Header search after solimbic: pill box over the header, results card with popular readings (sideways), recent
  searches, favorites, watchlist and live matches; type as the hero lead line at 16px.
- Site-wide sale: one setting, `SALE.percent` in `src/config/site.ts` (now 20). Prices show Etsy's price struck
  through and the sale price (in the card button); the announcement text takes the same percent. Must match the sale
  running in the Etsy shop. Phones' review cards show Etsy's price with a small "-20%".
- Home: popular readings as a sideways row with chevrons on tablets and desktop (18, six at a time), the first six two
  by three with "View all" on phones; reading cards with black-and-white stars (the reading's review average, else the
  shop's); reviews cut after five lines, opening whole in a dialog.
- Arabic pages mirror the layout (logo on the right): decided 2026-12-15, keep it.
- Favicon: the swirl alone, black, white when the device is in dark mode.
- Real Etsy data (26 listings, 300 latest reviews; shop id 39478590) synced 2026-12-15.
- GitHub secrets set: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `ETSY_API_KEYSTRING`, `ETSY_SHARED_SECRET`,
  `OPENAI_API_KEY`; variables `OPENAI_MODEL` (gpt-6.2-sol), `ETSY_SHOP_ID`.
- www.wizyclub.com → 301 → wizyclub.com (Cloudflare Single Redirect rule). Old Netlify site deleted 2026-12-15.
- The root URL picks the language in the browser (`src/pages/index.astro`); no server-side redirect on purpose.

## To do

1. Design review on real phones and desktop; tune spacing, copy and images from feedback.
2. Done: Share & Save links use the shop subdomain (`https://psychicmien.etsy.com/listing/{id}/{slug}`), applied in
   `etsyLink()` / `etsyShopLink()` (`src/lib/etsy.ts`).
3. Next content: free tarot draw, 78 card meanings, Turkish coffee reading guide, "which reading is right for you" quiz,
   live-psychic page with affiliate links, email signup, privacy/terms pages.
4. Brand: check the WizyClub trademark (USPTO, EUIPO) and common misspellings.
5. SEO / GEO: `docs/SEO-GEO.md`. Done 2026-12-16: structured data (`src/lib/seo.ts`, no Etsy ratings marked up),
   sitemap without the root page, share image, reading texts translated by the sync job, per-language titles,
   IndexNow. Also done 2026-12-16: Google Search Console (Domain property, verified via Cloudflare, sitemap
   submitted, included in generative AI features), Bing Webmaster Tools (imported from GSC, sitemap submitted),
   Cloudflare AI Crawl Control checked (no crawler blocked, training bots allowed on purpose), Cloudflare Web
   Analytics (automatic setup, beacon injected at the edge). Open: About/legal pages, card meanings, coffee guide.
