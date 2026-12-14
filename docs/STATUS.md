# Status and decisions

Last updated: 2026-12-14. Full research report (competitors, revenue, design direction):
https://claude.ai/artifact/EF9jGMtfvcFeKNiBAVk4TL

## Decisions

| Topic | Decision |
| --- | --- |
| Goal | Bring outside traffic to the PsychicMien Etsy shop. Etsy visits fell from 23,762 (2023) to ~700 (2026) while conversion stayed 4–7 %. |
| Brand | WizyClub (platform); PsychicMien stays the Etsy shop / reader name and should be shown, not hidden. Name lives in `src/config/site.ts`. |
| Framework | Astro 7, fully static. Old Next.js + Supabase app, admin panel and AdSense removed. |
| Languages | English (default), Spanish, Turkish, Arabic (RTL), Russian. Multilingual is a priority. |
| Hosting | Netlify now (psychicmien.netlify.app). Later: Cloudflare, same account as the private panel. Go-live with a domain comes later. |
| Etsy data | GitHub Actions every 6 h, public API-key-only endpoints. Never the panel's OAuth token. |
| Horoscopes | Fully AI (OpenAI), daily, English then translated. No manual approval. |
| Revenue | Etsy readings via Share & Save (not the Etsy affiliate program), live-psychic affiliates (Kasamba, Keen, Psychic Source) later, email list later. |

## State

- Live: skeleton only (home, readings, 12 sign pages × 5 languages), no visual design yet. Pages load in ~0.3 s.
- Listings are seed data copied from the panel (`migration/from-panel/`) until the Etsy sync runs.
- Horoscope pages show "on its way" until the OpenAI job runs.

## To do

1. GitHub → Settings → Secrets and variables → Actions:
   secrets `ETSY_API_KEYSTRING`, `ETSY_SHARED_SECRET`, `OPENAI_API_KEY`; variable `OPENAI_MODEL` (optional `ETSY_SHOP_ID`, `OPENAI_EFFORT`).
   Then run both workflows once by hand (Actions → Run workflow) and check the result.
2. Netlify: remove the old `@netlify/plugin-nextjs` build plugin and the old `NEXT_PUBLIC_*` env vars
   (the plugin is skipped via `NETLIFY_NEXT_PLUGIN_SKIP` in `netlify.toml` meanwhile).
3. Design: mobile + desktop drafts for home, reading and horoscope pages (Keen-inspired: light, warm, one clear CTA,
   trust numbers, real reviews). Then build them.
4. Confirm the Share & Save link format and apply it in `etsyLink()` (`src/lib/etsy.ts`).
5. Next content: free tarot draw, 78 card meanings, Turkish coffee reading guide, "which reading is right for you" quiz,
   live-psychic page with affiliate links, email signup, privacy/terms pages.
6. Brand: check the WizyClub trademark (USPTO, EUIPO) and common misspellings before buying the domain.
