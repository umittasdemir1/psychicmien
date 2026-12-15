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

- Live on https://wizyclub.com: skeleton only (home, readings, 12 sign pages × 5 languages), no visual design yet.
- Real Etsy data (26 listings, 300 latest reviews; shop id 39478590) synced 2026-12-15.
- GitHub secrets set: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `ETSY_API_KEYSTRING`, `ETSY_SHARED_SECRET`,
  `OPENAI_API_KEY`; variables `OPENAI_MODEL` (gpt-6.2-sol), `ETSY_SHOP_ID`.
- The root URL picks the language in the browser (`src/pages/index.astro`); no server-side redirect on purpose.

## To do

1. www.wizyclub.com serves the same pages as the apex (canonical tags point to the apex). Add a 301 redirect rule
   www → apex: the deploy token needs Zone | Single Redirect | Edit, or add it in the dashboard (Rules → Redirect Rules).
2. Delete the old Netlify site `psychicmien` (psychicmien.netlify.app) once Cloudflare is confirmed.
3. Design: mobile + desktop drafts for home, reading and horoscope pages (Keen-inspired: light, warm, one clear CTA,
   trust numbers, real reviews). Then build them.
4. Confirm the Share & Save link format and apply it in `etsyLink()` (`src/lib/etsy.ts`).
5. Next content: free tarot draw, 78 card meanings, Turkish coffee reading guide, "which reading is right for you" quiz,
   live-psychic page with affiliate links, email signup, privacy/terms pages.
6. Brand: check the WizyClub trademark (USPTO, EUIPO) and common misspellings.
