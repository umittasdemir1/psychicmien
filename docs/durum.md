# Status and decisions

Last updated: 2026-12-23. Open tasks, in order: `plan.md` (repo root). Plans: `docs/plan/odeme.md`,
`docs/plan/odeme-sonraki.md`, `docs/plan/uyelik.md`, `docs/icerik/seo.md`. Full research report (competitors, revenue, design direction):
https://claude.ai/artifact/EF9jGMtfvcFeKNiBAVk4TL

## Decisions

| Topic | Decision |
| --- | --- |
| Goal | Sell Mien's readings on the site itself, with outside traffic (search, social). Started as traffic for the PsychicMien Etsy shop (Etsy visits fell from 23,762 in 2023 to ~700 in 2026); since 2026-12-22 the site stands on its own. |
| Brand | WizyClub (platform); PsychicMien stays the Etsy shop / reader name and should be shown, not hidden. Name lives in `src/config/site.ts`. |
| Framework | Astro 7, fully static. Old Next.js + Supabase app, admin panel and AdSense removed. |
| Languages | English (default), Spanish, Turkish, Arabic (RTL), Russian. Multilingual is a priority. |
| Hosting | Cloudflare Workers (Workers Paid since 2026-12-20), static assets only, same account as the private panel; the members API is the one separate Worker (`api/`). Live on https://wizyclub.com (domain bought 2026-12-15 via Cloudflare). Deployed from GitHub Actions. Netlify dropped. |
| No Etsy (2026-12-22) | Nothing ties the site to Etsy: no API call, link, picture or marketplace name. The 576 Etsy reviews (with buyers' short names) and Mien's photo were read once and kept (D1 `reviews`, `src/assets/about/mien.webp`); the user chose to keep them knowing Etsy's API terms ask for fresh or deleted data. Etsy's trademark notice was taken out of the footer on 2026-12-22 (user's choice). Etsy keys removed from GitHub. |
| Horoscopes | Fully AI (OpenAI), daily, English then translated. No manual approval. |
| Revenue | Readings paid on the site (Whop); live-psychic affiliates (Kasamba, Keen, Psychic Source) later, email list later. |
| Copy rules | No "same day" / "same hour" anywhere in our own copy: orders placed in working hours (12:00–22:00 Türkiye time) are delivered within 1 hour, others at the start of the next working day (FAQ says this; Etsy descriptions already do). The hero invites, it does not sell: keywords go in `<title>`/meta (`seo.*` in ui.ts), not the H1. Lead with the real difference: Mien, a real person, writes every reading. Look at competitors' real copy before proposing headlines. |
| Home hero (2026-12-16) | H1 "What is your heart asking?" / "Kalbin sana ne soruyor?" (chosen from three options after a competitor check: Keen, Purple Garden, Psychic Source, Biddy Tarot, Trusted Tarot, Kasamba). Lead: "Tell Mien your question. Your cards are read by a real person, not an app, and your reading comes to you in writing, yours to keep." |
| Readings (catalogue) | WizyClub's own, in D1 (`products`, `product_texts`, `product_images`, migration 0011), edited in the panel (WizyClub → Ürünler, panel D68); imported once from Etsy 2026-12-22 with the same ids. `scripts/sync-products.ts` → `src/data/shop/products.json` for the build and the Whop prices. Pictures: uploaded in the panel to R2 `wizyclub-products`, served at img.wizyclub.com (a folder per picture: 1140/794/570 wide, 300 square; `etsySized()` picks the size); the imported readings' 104 pictures were moved there too (2026-12-22). |
| Reading codes (2026-12-22) | Every reading has WizyClub's own SKU (`WZ110008`: the Etsy shop's scheme, topic + method + number, with prefix WZ, not WC, which reads as "toilet"); its digits are the reading's code everywhere (D1, carts, orders, coupons, Whop metadata, page address `/{lang}/readings/{slug}-{code}/`). No Etsy listing id is used or shown; old ones redirect (`product_old_ids`, `_redirects`). New readings get their family's next number in the panel. Migration 0012. |
| Reading translations | English name, detail and description translated into es/tr/ar/ru in D1 by the sync job (`scripts/translate-products.ts`), only when the English changed (hash of the English beside each translation). A translation edited by hand in the panel is kept. `--force` re-translates everything. Voice as the rest of the site: Turkish "sen", Spanish "tú", Russian "вы". |

## State

- Live on https://wizyclub.com with the first full design (2026-12-15): home (hero, popular readings,
  real reviews, Meet Mien, signs, FAQ), readings with category filter and header search (?q=), horoscope index and 12 sign pages, × 5 languages.
  Fonts: Commissioner everywhere (FLAR axis: 100 for headings, 0 for text), plus Google Sans for Arabic letters on the Arabic pages; fetched at build time and self-hosted; tarot art in `src/assets/`.
- Payments on the site since 2026-12-19 (Whop, `PAYMENTS.enabled`): readings sold here go in a cart (at most 4
  different readings) and are paid together on /{lang}/checkout/; the rest link to Etsy. Prices follow Etsy minus
  `SALE.percent`, synced to Whop every 6 h. Next steps: `docs/plan/odeme-sonraki.md`.
- Member accounts live since 2026-12-20 (`docs/plan/uyelik.md`): the menu's account card opens Solimbic's account
  windows (sign in by emailed code, optional password, Google; birth date required, 18+; profile, avatar, contact
  preferences, linked accounts, delete account), 5 languages. API `wizyclub-api` on api.wizyclub.com (own D1 and KV,
  Cloudflare Email Sending from noreply@mail.wizyclub.com, Turnstile), deployed by `deploy-api.yml`. Members'
  language and currency go with the account. Privacy policy updated for accounts (5 languages).
- Agreements are kept as proof in D1 `consents` (2026-12-20, `api/src/agreements.ts`): kind 'terms' (terms of service +
  privacy, a required box at sign-up; members from before are asked once), kind 'order' (terms, refunds, delivery: the
  checkout box, sent as metadata `consent`, written by the webhook once per payment, guests too; orders before
  2026-12-20 have no record and get none, as there is no proof). Each row names the
  texts as shown: "page/lang/updated" (`acceptance()` in `src/lib/legal.ts`), and since 2026-12-21 the sentence beside
  the box ("checkout/tr/<hash>"): bump a legal page's `updated` when its text changes. Since 2026-12-21 each row also
  keeps who accepted (name, IP, approximate place, user agent; for an order as Whop saw the payment), and the texts and
  sentences themselves are kept once in D1 `legal_texts`, read from `/data/legal-{lang}.json` (migration 0005). Under
  Your account › Agreements each acceptance is a card ("Policies"); a tap shows it as a signed document on a white
  sheet, in the language it was accepted in (user's choice, 2026-12-21). Local preview: `?agreement=demo`.
- Orders page (2026-12-21): `/{lang}/orders/` (`src/scripts/orders.js`, `api/src/orders.ts`, migration 0006) replaces
  the side panel's orders: cards, one order in full (`?id=pay_…`), refund requests (D1 `refund_requests`, emailed to
  orders@wizyclub.com; a refund closes them). What was sent with each reading is kept in `orders.details` and emptied
  30 days after the payment by the API's nightly cron. Local preview: `?demo=1`. The panel's one-tap refund waits
  (user's choice: other panel work first); refunds are made in Whop meanwhile.
- A member's own things live only in D1, never in the browser (user's rule, 2026-12-20): favorites, cart, orders
  and coupons (`api/src/store.ts`, migrations 0002 and 0003; the watchlist was dropped 2026-12-20, its readings joined the favorites; the page holds them in memory,
  `src/scripts/site/member.js`; open tabs follow each other by BroadcastChannel). A guest's lists and cart stay in
  localStorage and move into the account at sign-in. Orders come from Whop's webhook (`POST /webhooks/whop` on
  wizyclub-api, `api/src/webhook.ts`: signature checked, payment read back from Whop, the member found by a signed
  tag in the payment's metadata or by email; a member's paid cart empties in D1). Coupons: Whop promo codes given
  to members from the panel's WizyClub mode (İndirimler ve kuponlar, D67; `npm run coupon` removed 2026-12-21). Privacy policy updated (5 languages).
- Menu after solimbic's (Inter): account card, favorites, orders, cart and my coupons (orders and coupons
  only for members),
  light/dark theme (follows the device until chosen), pages, and language and currency (daily rates, `scripts/sync-fx.ts`).
- Header search after solimbic: pill box over the header, results card with popular readings (sideways), recent
  searches, favorites and live matches; type as the hero lead line at 16px.
- Site-wide sale: one setting, `SALE.percent` in `src/config/site.ts` (now 20). Prices show Etsy's price struck
  through and the sale price (in the card button); the announcement text takes the same percent. Must match the sale
  running in the Etsy shop. Phones' review cards show Etsy's price with a small "-20%".
- Home: popular readings as a sideways row with chevrons on tablets and desktop (18, six at a time), the first six two
  by three with "View all" on phones; reading cards with black-and-white stars (the reading's review average, else the
  shop's); reviews cut after five lines, opening whole in a dialog.
- Arabic pages mirror the layout (logo on the right): decided 2026-12-15, keep it.
- Favicon: the swirl alone, black, white when the device is in dark mode.
- No data comes from Etsy since 2026-12-22: the readings and reviews are in WizyClub's D1, synced by `sync-shop.yml`.
- GitHub secrets set: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `OPENAI_API_KEY`, `WHOP_API_KEY`, and the
  rest the jobs name; variables `OPENAI_MODEL` (gpt-6.2-sol). Etsy's keys and `ETSY_SHOP_ID` removed (2026-12-22).
- www.wizyclub.com → 301 → wizyclub.com (Cloudflare Single Redirect rule). Old Netlify site deleted 2026-12-15.
- The root URL picks the language in the browser (`src/pages/index.astro`); no server-side redirect on purpose.

## To do

The open tasks, all plans together and in order: `plan.md` at the repo root. The list below is the history.

1. Design review on real phones and desktop; tune spacing, copy and images from feedback.
2. Done: Share & Save links use the shop subdomain (`https://psychicmien.etsy.com/listing/{id}/{slug}`), applied in
   `etsyLink()` / `etsyShopLink()` (`src/lib/etsy.ts`).
3. Next content: free tarot draw, 78 card meanings, Turkish coffee reading guide, "which reading is right for you" quiz,
   live-psychic page with affiliate links, email signup (privacy/terms pages done 2026-12-18; free tarot draw done).
4. Brand: trademark check cancelled (user's choice, 2026-12-21).
5. SEO / GEO: `docs/icerik/seo.md`. Done 2026-12-16: structured data (`src/lib/seo.ts`, no Etsy ratings marked up),
   sitemap without the root page, share image, reading texts translated by the sync job, per-language titles,
   IndexNow. Also done 2026-12-16: Google Search Console (Domain property, verified via Cloudflare, sitemap
   submitted, included in generative AI features), Bing Webmaster Tools (imported from GSC, sitemap submitted),
   Cloudflare AI Crawl Control checked (no crawler blocked, training bots allowed on purpose), Cloudflare Web
   Analytics (automatic setup, beacon injected at the edge).
6. Next, in this order (agreed 2026-12-16):
   1. Tarot card meaning pages for our 22 cards × 5 languages (picture, upright/reversed, love, work, yes/no; links to
      the free draw and a matching Etsy reading). Before publishing, review the symbols noted earlier (Hermit's lantern
      star, crescent-and-star card back).
   2. Horoscope sign pages: a stable section under the daily text (traits, element, ruling planet, compatibility).
   3. Turkish coffee reading guide + symbol dictionary (tr, ar, ru first).
   4. Done 2026-12-18: Meet Mien on the home page carries Mien's own text (`src/content/about/{lang}.md`; tr.md is
      the original, in "sen"; the others are translations), with a signature. No separate About page (user's choice).
   5. Done 2026-12-18 in English: Privacy, Terms, Disclaimer (with the affiliate disclosure) and Refunds, at
      `/[lang]/{privacy,terms,disclaimer,refunds}/` (Delivery added 2026-12-19, `/[lang]/delivery/`, 5 languages: working
      hours 12:00–22:00 Türkiye time, within 1 hour, else next working day; replaces the long line on the checkout) (texts in `src/content/legal/{lang}/`, `src/lib/legal.ts`), styled after
      solimbic.com's legal pages; "for entertainment" note and a Legal column in the footer. Rules agreed with the user:
      no Whop or Etsy names in the texts (providers by kind), brand only (no personal name), hello@ and legal@wizyclub.com
      (`SITE.email`; since 2026-12-20 mail for wizyclub.com is Google Workspace Business Standard: mailbox
      umit@wizyclub.com with the aliases hello, legal, mien, social, support, orders (automatic order emails); MX smtp.google.com, SPF
      include:_spf.google.com, DKIM google._domainkey, DMARC p=none. Cloudflare Email Routing, which forwarded hello@
      and legal@ before, is off; Email Sending on mail.wizyclub.com is unchanged), full refund until delivery and none after,
      questions/readings/emails kept 30 days, cup photos 7 days, automated content described as made "with the help of
      our data providers" (no "AI" wording). Translated into es/tr/ar/ru the same day. The name "Mien" appears nowhere in the legal texts (user's
      rule); bold text and links there are black, not brand red. FAQ answers name no Etsy (2026-12-18): delivery "comes to you privately", payment "handled by our payment provider". The footer no longer links the Etsy shop.
   6. Social profiles (Pinterest first) → `SITE.profiles` in `src/config/site.ts` (schema.org sameAs).
   7. Done 2026-12-18: lighter pages. The readings for favorites and search are one file per language
      (`/data/saved-{lang}.json?v=<hash>`, `src/lib/saved-data.ts`), the site's script is one cached file
      (`src/scripts/site/`), stars are one symbol per page; the home page went from 34 KB to 22 KB (gzip). Also:
      `Base.astro` split into `src/components/site/`, `global.css` into parts under `src/styles/`, `migration/` removed.
   8. Live 2026-12-19: payments on the site with Whop (`PAYMENTS.enabled`; reading form on the reading page, split
      checkout (per reading until 8a), discount codes, /checkout/thanks/ as Whop's redirect). Was:
      plan in `docs/plan/odeme.md` (draft 2026-12-18, waiting for the user's decisions in stage 0). Needs 5 first.
   8a. 2026-12-19: a cart. "Add to cart" on the reading page (with a quantity, 1-10: every Whop plan now has
      allow_multiple_quantity, set by sync-whop), a cart panel from the header's bag (Lucide paper-bag, red dot with
      the count; `src/scripts/site/cart.js`, kept in localStorage), one checkout for the whole cart at /{lang}/checkout/
      (Whop Elements `items`, one payment; answers as metadata per line, so at most 4 different readings: Whop takes
      40 metadata pairs). The per-reading /{lang}/checkout/{id}/ pages are gone. The cart empties on the thank-you
      page once paid. Whop's limits were measured (40 pairs, 512 characters a value). Next: a real payment with the
      cart (`docs/plan/odeme-sonraki.md` 0b): Whop charges the cart total (its own summary is hidden), the answers are
      readable on the order, and how a promo code limited to one product applies to a cart with other readings.
   8b. Next (plan 2026-12-19, `docs/plan/odeme-sonraki.md`): Apple Pay / Google Pay, PayPal, discount codes, subscription.
   8c. Done 2026-12-19, checkout trust and polish:
      - Prices are tax-inclusive: every Whop plan `override_tax_type: "inclusive"` (kept by sync-whop). "Taxes included"
        under the price on readings paid on the site (not Etsy ones: Etsy may add US sales tax) and under the total.
      - **Replaced 2026-12-25 (#75): fixed prices in five currencies, nothing converted (`AGENTS.md`).** Before: Whop shows the buyer's currency by IP at its own rate (~2 % over ours, no rate API). Not synced
        (user's choice); a "currency conversion" link under the totals opens a window with each price here and in
        dollars, our rate and date, and why Whop's amount can differ.
      - A digital service confirmation box (terms, refund and delivery policies linked in its sentence, new tab) must be
        ticked before paying: until then Whop's form is dimmed and inert, and the line above it says why (a click
        shows the box, the page scrolls only if it is out of sight); once ticked the same line says card details go to
        the payment provider.
      - Skeletons: Whop's form shows our skeleton in its measured layout (card only) until Whop is ready and has gone
        quiet for 1.2 s (its card fields load later and send nothing); the summary shows a skeleton until the readings
        and pictures are in. Each side appears whole.
      - Reading page: reviews under the photo (as wide as photo + thumbnails), a scrolling row of square cards with
        faded edges and chevrons beside the "shown in original language" note; glass frame on the active thumbnail;
        breadcrumbs 5px under the header.
      - Free tarot on the home page: the deck appears once a reading type is chosen, sizes itself once, no page jumps
        (scroll anchoring off on html and body); SEO descriptions without the reader's or shop's name.
   8d. Done 2026-12-20, membership live: `docs/plan/uyelik.md`. Cloudflare moved to Workers Paid first ($5/month:
      the free plan's daily D1 limits were shared with the panel, which went over them twice, D29, D34). Adds
      `api.wizyclub.com` (its own Worker, D1 `wizyclub` and KV). Still open: the panel link (members beside Etsy
      customers, stage 5), Microsoft sign-in on since 2026-12-28; Facebook dropped (user's choice, 2026-12-28: Meta asks for business documents, `docs/hesap/meta.md`).
   8e. Done 2026-12-22: guides (tarot cards, zodiac profiles, coffee guide and symbols, quiz), dream dictionary
      (`/dream-meanings/`), newsletter without an account, and the members' dream reader (round WizyClub button on
      every page, chat window, one AI reading a day on gpt-6-luna, nothing stored; it opens by itself on dream pages on
      wide screens, a bubble invites on phones). Open: the privacy policy still says readings' questions never go to
      automated systems, though the panel's AI drafts send them (plan.md).
   8f. Done 2026-12-22: new menus (Readings, Astrology, Explore) and footer (most visited links from Cloudflare Web
      Analytics, social icons still without links), one newsletter list for the form and the members' switch (migration
      0018), Wizy redefined (`api/src/wizy.ts`), the home page's lower parts only as tall as their content.
   9. In about a week: read Search Console, Bing (AI Performance) and Cloudflare Web Analytics together.
   Done 2026-12-25: the readings page H1 is an invitation like the home H1 (#4).
   Done 2026-12-26: the account section in the terms (#33), the bank's approval link in the "payment failed" email (#71), where a sale
      came from (#72, migration 0031), "download my data" (#31), account tests before every API deploy (#32), the panel's Ödemeler (#29)
      and Bülten (#26, migration 0032). #19 done too.
      Then: installs counted (#61, 0033), the cancel screen's 20% offer (#74, 0034), a guest's checkout reminder (#73, 0035), sent readings
      open in the account for 30 days (#42, 0036), the weekly horoscope email (#43, 0037; first one Monday 2026-12-28). The panel (D91) needs
      0033-0037 live first. Not tried with the live Whop key: whether it may put the offer's code on a membership (`member:manage`).
