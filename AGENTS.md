# WizyClub (psychicmien repo)

Static, multilingual sales site for the PsychicMien Etsy shop. Its job: bring outside traffic and send it to the Etsy
listings (plus live-psychic affiliates and an email list later). Decisions, current state and the to-do list: `docs/STATUS.md` (read it first).

## Stack and rules

- **Astro 7, `output: "static"`.** Every page is built ahead of time. No server code, no database. Check
  `node_modules/astro` types/docs before using an API — Astro 7 may differ from older versions.
- **Languages:** `en` (default), `es`, `tr`, `ar` (right-to-left), `ru`. All pages live under `src/pages/[lang]/`.
  UI strings are in `src/i18n/ui.ts` (English complete, others fall back to English). Use CSS logical properties
  (`margin-inline-start`, not `margin-left`) so Arabic mirrors correctly.
- **Data comes from GitHub Actions, never from the browser or at request time:**
  - `scripts/sync-etsy.ts` → `src/data/etsy/*.json`, every 6 h (Etsy API Terms: listing content ≤ 6 h old).
  - `scripts/generate-horoscopes.ts` → `src/data/horoscopes/daily.json`, daily (OpenAI).
  The commit triggers a rebuild on the host.
- **Etsy:** only public, API-key-only endpoints. Never use or refresh the OAuth token of the private panel
  (thedottiefamily.com, repo `umittasdemir1/etsy`): only the panel's live Worker may refresh it. The Etsy attribution
  notice (`src/config/site.ts`) must stay on every page. All outbound Etsy links go through `etsyLink()`.
- **Hosting:** Netlify now (`netlify.toml`), Cloudflare later (same account as the panel). Keep the site host-agnostic:
  no host-specific runtime features. Do not add Cloudflare D1: its free-plan limits are shared with the panel.
- **Brand name** lives only in `src/config/site.ts`.

## Commands

```bash
npm run dev            # local dev server
npm run build          # static build into dist/
npx astro check        # type check
npm run sync:etsy      # needs ETSY_API_KEYSTRING, ETSY_SHARED_SECRET
npm run gen:horoscopes # needs OPENAI_API_KEY, OPENAI_MODEL
```
