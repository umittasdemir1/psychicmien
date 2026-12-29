# SEO and GEO plan (Google, Bing, AI answer engines)

Researched 2026-12-16 against the live build (`dist/`, 212 pages) and current Google / Bing / Cloudflare documentation.
Sources at the end. Priority: **P0** = fix before pushing traffic, **P1** = next weeks, **P2** = later. Checklist at the
end, updated 2026-12-20 (the research text above it is kept as written on 2026-12-16).

## Main points

1. Google says AI Overviews and AI Mode use the **same ranking systems as normal Search**. No llms.txt or special markup is
   needed ("still SEO"). For ChatGPT, Copilot and Perplexity, the useful extra steps are **Bing** (Bing Webmaster Tools,
   IndexNow) and **letting their search crawlers in** (Cloudflare settings).
2. The site's biggest weakness is not technical. Apart from horoscopes, **most indexable pages are Etsy copy**: the
   reading pages repeat the Etsy description, in English, on all five languages. Original, useful content per language
   (tarot card meanings, coffee reading, an About page for Mien, etc.) brings more traffic than any tag.
3. Three technical problems need fixing (P0 below): star ratings taken from Etsy, sitemap entries, and reading
   pages that aren't translated.

## P0: fix first

### 1. Remove `aggregateRating` from the reading pages' Product JSON-LD
`src/pages/[lang]/readings/[id].astro` marks up the Etsy reviews' average. Google's review snippet rules say
"Don't aggregate reviews or ratings from other websites." The Etsy reviews are exactly that, and breaking this rule can
bring a manual action. Keep the reviews **visible** on the page (fine for users and AI), and drop only the markup.
Keep `Product` + `Offer` (name, image, price, availability, url): that is allowed. Also add `sku` (listing id), `brand`
(PsychicMien) and, while a sale is on, make sure `price` is the price Etsy really charges (`SALE.percent` must match the
shop).

### 2. Sitemap
- `https://wizyclub.com/` (the noindex language-picker page) is in `sitemap-0.xml`. A noindex URL in a sitemap is a
  contradiction Search Console flags. Leave it out with the sitemap integration's `filter`.
- The sitemap's hreflang lists `en` twice (`/` and `/en/`). The HTML says `/en/` (correct). Once `/` is filtered out,
  this goes away. Optionally drop hreflang from the sitemap (`i18n` option) and keep only the HTML tags: Google treats
  both the same, and having both adds nothing.
- Add `lastmod` (horoscope pages: the daily date; readings: `syncedAt`).

### 3. Reading pages: content is English on /es /tr /ar /ru
Google: "Localized versions of a page are only considered duplicates if the main content of the page remains
untranslated." So the 104 non-English reading pages are duplicates of the English ones. Google will pick one, and
the Turkish/Spanish/... pages will not rank. Two options:
- **Recommended:** translate the title and description at build time in the Etsy sync job (OpenAI, like the horoscopes).
  Cache each translation by a hash of the English text in `src/data/etsy/i18n/{lang}.json`, so only changed listings
  are translated again (Etsy text rarely changes, so the cost is near zero). Keep `lang` correct on that text.
- **Stopgap until then:** `noindex` on non-English reading pages (or a canonical to `/en/`), so they don't count as
  thin duplicates.

### 4. Titles, descriptions and H1s with search words, written per language
- Home `<title>` is just "WizyClub", and the H1 is "Clarity for every chapter". Neither says what the site is. Example:
  `Psychic & Tarot Readings Online, Same-Day | WizyClub`; the H1 or lead names "psychic reading / tarot reading".
- `/readings` H1 "Readings" → e.g. "Psychic and tarot readings". `/horoscope` → "Daily horoscope for all 12 signs".
- Do keyword research **per market** and don't translate word for word. Examples: TR *tarot falı, aşk falı, kahve
  falı, burç yorumları*; ES *lectura de tarot gratis, tarot del amor, horóscopo de hoy*; RU *гадание на таро,
  гороскоп на сегодня*; AR *قراءة التاروت, برجك اليوم*. Free tools: Google Search Console queries (after launch),
  Google Trends, autocomplete, Bing Keyword Research (in Bing Webmaster Tools).
- Title ≤ ~60 characters, description ~140–155, both in `src/i18n/ui.ts` per language.

### 5. Social preview image on every page
`og:image` exists only on home and reading pages. Add a default 1200×630 image (logo + tarot art, one per language if
possible) for all other pages, plus `og:image:width/height/alt`. Pinterest, WhatsApp, Telegram and X show the link
much better with it. Pinterest is a large traffic source for tarot/astrology. Later: one image per horoscope sign.

### 6. Let the answer engines in (Cloudflare + Search Console)
- **Cloudflare → wizyclub.com → AI Crawl Control / Bots / "Block AI bots" and "Managed robots.txt":** check these by
  hand. Since July 2025, Cloudflare blocks AI crawlers by default on new zones, and the defaults changed again on
  2026-09-15 (search bots allowed, training/agent bots blocked on pages with ads). wizyclub.com was added 2026-12-15,
  so it got the new defaults. Make sure **OAI-SearchBot, ChatGPT-User, PerplexityBot, Claude-SearchBot / Claude-User,
  Bingbot, Googlebot** are allowed. For a sales site that wants to be mentioned, the advice is to allow the training
  bots too (GPTBot, ClaudeBot, Google-Extended, Applebot-Extended): the content is marketing, and being in the models
  helps the brand. Your decision.
- If Cloudflare's managed robots.txt is on, it adds lines in front of `public/robots.txt`. Check the live
  `https://wizyclub.com/robots.txt` after changing it.
- **Search Console:** add a Domain property (DNS TXT on Cloudflare), submit `sitemap-index.xml`, and check that the site
  is **included in "Search generative AI features"**: since 2026 this is a setting there, and a site must be in it to
  appear in AI Overviews / AI Mode.
- Don't put `nosnippet` / small `max-snippet` on pages: AI features need a page that can show a snippet.

## P1: next weeks

### Bing = ChatGPT/Copilot visibility
- Bing Webmaster Tools: import the site from Search Console. Its **AI Performance** report (since 2026-02) shows
  citations in Copilot and Bing AI answers, the only first-party AI citation data there is.
- **IndexNow:** after each deploy, send the changed URLs (daily the 60 horoscope pages, after each Etsy sync the changed
  reading pages) to `api.indexnow.org`. That is one `curl` step at the end of `deploy.yml`. The key file goes in
  `public/` (static, no Worker). Bing, Yandex (important for `/ru/`), Seznam and Naver all share it.

### Structured data (only what earns something)
| Page | Markup | Why |
| --- | --- | --- |
| Home (every language) | `Organization` (name, logo, url, `sameAs`: Etsy shop, social profiles) + `WebSite` | Entity: tells Google/AI that WizyClub = PsychicMien on Etsy. Helps knowledge panel and brand answers. |
| About / Meet Mien page | `Person` (Mien) linked from Organization | E-E-A-T: a real reader with experience. |
| Reading, horoscope sign, tarot card pages | `BreadcrumbList` | The visible breadcrumbs already exist; the markup shows them in results. |
| Horoscope sign | `Article` with `datePublished`/`dateModified` = the daily date, `inLanguage` | Freshness signal. |
| Home FAQ | `FAQPage` stays harmless, but **Google stopped showing FAQ rich results on 2026-05-07**. Keep the visible FAQ (AI engines quote Q&A text); the markup is optional. |

No special "AI" schema exists, according to Google.

### Trust pages (also needed for affiliates and the email list)
About (Mien: years of experience, how a reading is made, photo, Etsy record: rating, number of reviews, years on Etsy),
Contact, Privacy, Terms, **Affiliate/Share & Save disclosure** (FTC, and Google's link guidance → `rel="sponsored"` on
affiliate links once Kasamba/Keen are added), and a short "for entertainment; not medical, legal or financial advice"
note in the footer. Google's 2026 core updates hit sites with no real author behind them. Mien is real, which is an
advantage: show it.

### Content that ranks and gets cited (in order of value)
1. **Tarot card meanings** (upright/reversed, love, career, yes/no), × 5 languages (for us: the 22 cards of our own
   deck, decided 2026-12-16, not 78), written per language with
   our own deck pictures. This is the biggest steady search demand in the niche. Each card page links to the free draw and
   to the matching Etsy reading.
2. **Turkish coffee reading guide + symbol dictionary**: huge demand in TR, AR and RU, few good sources outside Turkish.
3. **Free tarot tools**: yes/no tarot, 3-card love spread (the free draw is a start). Tools bring repeat visits and links.
4. **Sign pages with evergreen content**: under the daily text, a stable section (traits, element, ruling planet,
   compatibility, dates). Then the page has lasting substance and isn't just commodity text that changes daily.
5. **Compatibility:** only if each pair page is really good. 144 × 5 template pages would fall under "scaled content
   abuse" (Google: generating many pages without added value, whatever the method).
6. **Own data:** e.g. "What 2,700 readings were about: the most asked love questions" (anonymized, from orders).
   AI engines and journalists cite original numbers.

### Writing rules for GEO (AI citation) that also help SEO
- Answer first: the first 1–2 sentences under each heading answer the question alone ("The Tower reversed means …").
- Self-contained passages: each section makes sense if quoted alone, and names the thing ("The Star card", not "it").
- Concrete, checkable facts: delivery time, price range, number of readings/reviews with their source, dates.
- One entity name everywhere: "WizyClub, the site of Etsy reader PsychicMien (Mien)".
- A visible "Updated on" date on content pages, and keep it true.
- Real headings (H2/H3 per question), lists and tables where they fit. Semantic HTML is already good.
- Daily AI horoscopes are allowed (Google cares about value, not about whether AI wrote them), but keep them specific and
  correct, and never multiply URLs for them (one page per sign and language, as now: good).

### Off-site (where AI engines get their sources)
- **Pinterest:** a business account, a pin per card/sign/reading with the og image. It is a search engine for this
  niche and a steady link source.
- Short videos (TikTok/YouTube Shorts/Instagram) with the site in the profile. YouTube is heavily cited in AI answers.
- Reddit / forums: answer genuinely as Mien (no spam). Perplexity and ChatGPT cite Reddit often.
- The Etsy shop's About section and the social profiles link to wizyclub.com (`sameAs` both ways).

## P2: performance and polish

Most of this is already good: static pages, self-hosted fonts with `optional`, almost no JS, immutable `_astro`
caching. Remaining:
- Reading pages: the first Etsy image is the LCP element. Give it `fetchpriority="high"` (no `loading="lazy"`), add
  `<link rel="preconnect" href="https://i.etsystatic.com">`, and `srcset` with Etsy's sizes (`il_340x270`,
  `il_570xN`, `il_794xN`, `il_fullxfull`) so phones don't download large files.
- Done 2026-12-18: the per-listing search/saved data is one hashed static file per language
  (`/data/saved-{lang}.json?v=…`), the site's script one cached file; the home page went from 34 KB to 22 KB (gzip).
  The account screens (2026-12-20) follow the same rule: their code and words load only for members or at a tap on
  the account card, so other pages carry nothing extra.
- Check Core Web Vitals (LCP < 2.5 s, INP < 200 ms, CLS < 0.1) with PageSpeed Insights now. Search Console's CWV report
  works only after real traffic.
- Measurement without cookies: Cloudflare Web Analytics (free). Watch referrers `chatgpt.com`, `perplexity.ai`,
  `copilot.microsoft.com`, `gemini.google.com` (ChatGPT adds `utm_source=chatgpt.com`). Etsy shop stats show wizyclub.com
  as a source thanks to the current `Referrer-Policy` (keep it).
- `llms.txt`: Google ignores it, and other engines barely use it. Optional (5 minutes, no harm). Not a priority.

## Checklist

- [x] P0.1 Remove `aggregateRating`; add `sku`, `brand` to Product JSON-LD
- [x] P0.2 Sitemap: filter `/`, `lastmod`, decide sitemap hreflang
- [x] P0.3 Reading texts translated in the sync job (`scripts/translate-listings.ts`, cache `src/data/etsy/translations.json`); untranslated pages noindex, no hreflang, not in sitemap
- [x] P0.4 Titles and descriptions per language (`seo.*` in ui.ts). Home H1 is now an invitation ("What is your heart
  asking?", 2026-12-16; keywords stay in `<title>`/meta). The readings page H1 too (2026-12-25)
- [x] P0.5 Default og:image (1200×630) on all pages
- [x] P0.6 Cloudflare AI crawler settings (nothing blocked); Search Console Domain property + sitemap + generative AI inclusion
- [x] P1 IndexNow step in `deploy.yml` (`scripts/indexnow.mjs`, key file in public/). Bing Webmaster Tools set up, sitemap submitted
- [x] P1 Organization/WebSite/BreadcrumbList/Article JSON-LD (`src/lib/seo.ts`). No About page (user's choice: Meet Mien
  on the home page), and no personal name in markup or legal texts, so no `Person`
- [x] P1 Trust pages (2026-12-18/19, 5 languages): Privacy (accounts added 2026-12-20), Terms, Disclaimer (with the
  affiliate disclosure), Refunds, Delivery; "for entertainment" note in the footer; Meet Mien on the home page;
  contact by hello@ and legal@ (no contact form)
- [x] P1 Tarot card meanings (22 × 5), coffee reading guide and symbols, sign profiles, "which reading" quiz (2026-12-22)
- [x] P1 Dream dictionary (2026-12-22): ~1,200 dreams, letter pages, 178 dreams × 5 languages with their own page
  ("… what does it mean?" titles, descriptions ≤ 160 characters, 8 versions, related dreams, update day in the page,
  Article data and sitemap); grows from Search Console demand, 50–100 pages a month (plan.md)
- [x] P1 Astrology pages (2026-12-29): rising sign calculator (FAQ data), compatibility with a page for each of the 78 pairs, zodiac gifts
  (Article data); 81 addresses × 5 languages, in the sitemap, linked from the menu
- [ ] P1 Pinterest + social profiles, `sameAs`
- [x] P2 LCP image tuning (srcset from Etsy sizes, preconnect); Cloudflare Web Analytics (automatic); shared saved data
  file (2026-12-18). Open: CWV check (plan.md 6)
- [x] P1 First read of Search Console, Bing AI Performance and Web Analytics together (2026-12-23, below)

## First read (2026-12-23)

- **Google, 15–21 December:** 35 clicks, 7,120 impressions, CTR 0.5%, average position 11.9; 0 clicks on 16 December, 13
  on the 20th, 11 on the 21st. Nearly all of it is the Arabic daily horoscopes: aquarius 3,334 impressions / 2 clicks
  (position 9.2), virgo 1,306 / 5 (9.6), gemini 571 / 6 (11.5), scorpio 484 / 5 (11.1). Countries by impressions: Iraq
  2,191, Egypt 2,150, Lebanon 279, Yemen 226, Turkey 175.
- **Biggest query:** "برج الدلو حظك اليوم", 2,172 impressions at position 8.8, no click. The Arabic sign titles say
  "برج الدلو اليوم" and do not have the words "حظك اليوم".
- **Index (as of 18 December):** 215 in, 45 out (21 alternates with a canonical, 5 noindex, 18 crawled but not indexed yet,
  1 not found). Sitemap read on 22 December: 1,459 pages. The report is older than the new reading addresses.
- **The page not found** was `/ru/disclaimer/{refunds}`: the links inside all 25 legal pages were never filled in
  (Markdown writes the braces as %7B/%7D). Fixed the same day in `src/lib/legal.ts`.
- **Google's generative AI features:** 3 impressions, 0 clicks. **Bing:** 0 clicks, 0 impressions, 0 AI citations; its
  sitemap read on 22 December counted 295 pages.
- **Cloudflare, 15–23 December:** about 1,200 page views, sampled, most from Turkey (our own testing is in it and cannot
  be told apart). About 39 visits came from Google.

## Full check (2026-12-23)

Every built page (1,472) read by a script: titles, descriptions, headings, canonical, hreflang, links, JSON-LD, sitemap.

- Fixed: 398 language links and 459 hreflang tags of the dream letter pages led to pages that do not exist; 10 noindex pages
  (orders, newsletter) were in the sitemap; 27 of 29 shared titles; titles over 60 characters drop the brand and
  descriptions are cut at 160 (`pageTitle`, `fitDescription` in `src/lib/seo.ts`); reading types have search titles
  (`seo.type.*`); breadcrumbs marked up on the horoscope, readings and free tarot pages.
- IndexNow: Bing had answered 403 in every deploy log looked at (22–23 December) while Yandex took the same key. New key; right
  after it Bing answered "SiteVerificationNotCompleted, wait". A refusal now shows as a warning on the run.
- Left: two readings with the same name and line (WZ120005, WZ120010; renamed in the panel); http:// now goes to https://
  (Cloudflare "Always Use HTTPS", turned on the same day).

## Reading texts (2026-12-24)

All 26 readings were rewritten in the five languages from Google's search suggestions per market (before, 17 shared one text and
eleven shared a name). Keep these rules when a reading is added or edited in the panel:

- One search intent per reading; name and line unique in every language, and in line with the words drawn on its picture.
- The first paragraph answers "what is this reading" in 60 to 155 characters: it is also the page's search description.
- Then: what it does, four questions people ask, "which reading is right for you" (names the neighbouring readings), what you
  get, how to order, about PsychicMien, before you order. Headings in capitals (in Arabic, a short line), at most 40 characters.
- `<title>` is the name with its line when both fit 60 characters (`listingSeoTitle`).
- Turkish (2026-12-25, from an outside review the user brought): the shop is "Fal ve Yorumlar", never "Okumalar" as a heading; types
  by topic ("Aşk ve İlişkiler", "Sorusuz Fal"), names keep "… Tarot Falı", the searched words. Its 26 new titles and descriptions wait
  until the texts of 24 December have 3 to 4 weeks of Search Console figures (PLAN #67).
- One figure for clients everywhere: over 3,000 (`STATS`). No PDF, no "up to 3". No "same day/hour", no claim that is not true of every order.
- A new English name changes the address; the old one redirects by itself.

## Second read (2026-12-28)

- **Google since 16 December:** 99 clicks, 33,192 impressions; 13 to 14 clicks a day on 24–26 December, 35 of those 40 from the dream
  pages. Sitemap 1,794 pages, no errors. 26 of 28 pages inspected are indexed (not: `/ar/horoscope/gemini/`, `/en/readings/intuitive-psychic-reading-320003/`).
- **Arabic horoscopes fell:** about 1,700 impressions a day at position 10–11 (20–22 December), 810 on the 23rd, about 120 at position 31–61
  (24–26). Cause not known: a new site's first showing may have ended; the titles and texts changed on the 23rd and the dream pages came
  on the 22nd. Left alone on purpose; look again about 5 January.
- Dream pages 6,111 impressions on the 24th, 4,288 on the 26th; tarot cards at position 45–65, no click; readings 362 impressions, 5 clicks in all.
- **Bing:** 0 clicks, 0 impressions, 0 pages in its index, 0 to 5 pages crawled a day; sitemap read (1,794), IndexNow answers 200 to the
  new key. 100 pages sent by hand through its URL Submission API on 28 December (home and section pages, the 26 readings in English
  and Turkish, 20 dreams); limit 100 a day, 400 a month.

## Sources

- Google, AI optimization guide (AI features in Search): https://developers.google.com/search/docs/fundamentals/ai-optimization-guide
- Google, Review snippet guidelines: https://developers.google.com/search/docs/appearance/structured-data/review-snippet
- Google, Search docs changelog (FAQ rich result removed 2026-05-07): https://developers.google.com/search/updates/search_docs_updates
- Google, Localized versions / hreflang: https://developers.google.com/search/docs/specialty/international/localized-versions
- Google, Generative AI content guidance: https://developers.google.com/search/docs/fundamentals/using-gen-ai-content
- Google, March 2024 spam policies (scaled content abuse): https://developers.google.com/search/blog/2024/03/core-update-spam-policies
- Cloudflare, AI traffic options changelog (2026-07-01): https://developers.cloudflare.com/changelog/post/2026-07-01-ai-traffic-options/
- Cloudflare, Block AI bots: https://developers.cloudflare.com/bots/additional-configurations/block-ai-bots/
- Bing, AI Performance in Webmaster Tools: https://blogs.bing.com/webmaster/February-2026/Introducing-AI-Performance-in-Bing-Webmaster-Tools-Public-Preview
- Bing, AI visibility insights (2026-06): https://blogs.bing.com/search/June-2026/New-AI-Visibility-Insights-in-Bing-Webmaster-Tools-Intents-Topics-Citation-Share-Compare
- Third-party GEO overviews (treated as unverified): https://en.wikipedia.org/wiki/Generative_engine_optimization, https://devtoollab.com/blog/generative-engine-optimization-guide

## Indexing requests by hand (2026-12-23)

Google took 11 requests, then "quota exceeded" (daily). Sent: ar horoscope aquarius, virgo, libra, capricorn, gemini,
scorpio, cancer, taurus, aries; tr aries; ru taurus. The last four were unknown to Google.
Next, in this order: ar leo, ar sagittarius, en/readings/love (unknown), tr/readings/love and ru/tarot-cards (crawled,
not indexed), ar pisces. State of the 60 sign pages: 56 indexed; of the 50 main pages: 47 indexed.
