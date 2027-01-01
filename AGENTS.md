# WizyClub (psychicmien repo)

Static, multilingual site that sells Mien's (PsychicMien's) readings itself, paid on the site (Whop). It stands on its
own: nothing ties it to the Etsy shop any more (user's choice, 2026-12-22). Next: live-psychic affiliates and an email list. The whole plan, every open task in order, on one page: `plan.md` (keep it current: move what is done to `docs/bitenler.md`, add what is agreed). Decisions and current state: `docs/durum.md` (read both first).

**`isler.md`** (repo root, Turkish; user's choice, 2026-12-23) is the user's own short, numbered list of the same open
tasks; they ask for work by its number ("16'yı yap"). Every open item in `plan.md` carries that number (`#16`). Change both
files in the same commit: a finished task leaves both for `docs/bitenler.md` (its short line with the date on top of "Kısa liste", its
`plan.md` entry, ticked, under "Ayrıntılar"), so the two hold only open work; a new one takes the next free number in both; the date, open count and next number at the top are kept right. A number never
changes and is never used again. In `isler.md` one plain sentence per task, no technical words.

**Documents** (user's rule, 2026-12-28: names in one tidy order). The root holds only `isler.md`, `plan.md`, `readme.md` and `ruyalar.md` (how the dream texts are written and from what sources; user's choice, 2026-12-28), and
`AGENTS.md` and `CLAUDE.md`, the only names in capitals (the tools look for exactly these). All else is in `docs/`, short lower-case Turkish names, words joined by `-`, no accents: `durum.md`, `bitenler.md`, `plan/` (how a part
was built: payment, accounts, memberships), `icerik/` (what the texts rest on: SEO, dreams, tarot), `cizim/` (picture prompts), `hesap/` (social, Meta,
Microsoft). A finished to-do or draft is deleted, not kept (Git has it). Screenshots the user drops in the root are never committed.

## Stack and rules

- **Astro 7, `output: "static"`.** Every page is built ahead of time. No server code, no database. Check
  `node_modules/astro` types/docs before using an API — Astro 7 may differ from older versions.
- **Languages:** `en` (default), `es`, `tr`, `ar` (right-to-left), `ru`. All pages live under `src/pages/[lang]/`.
  UI strings are in `src/i18n/ui.ts` (English complete, others fall back to English). Use CSS logical properties
  (`margin-inline-start`, not `margin-left`) so Arabic mirrors correctly.
- **Data comes from GitHub Actions, never from the browser or at request time:**
  - **The readings are WizyClub's own, not Etsy's** (user's choice 2026-12-21): D1 `wizyclub` tables `products`,
    `product_texts` (5 languages), `product_images` (migration 0011), edited in the panel's WizyClub mode → Ürünler.
    Imported once from Etsy on 2026-12-22. A reading is known by its own code, never by an Etsy id (user's choice,
    2026-12-22; migration 0012): SKU `WZ110008` = WZ + topic digit + method digit + four-digit number in that family
    (the Etsy shop's SKU scheme with WizyClub's prefix; the imported readings kept their Etsy SKU's digits, PM → WZ),
    and the code is the SKU's digits (`products.id` = 110008), used by pages, carts, favourites, orders, coupons and
    Whop (`{ product_id, sku }` metadata). Pages are `/{lang}/readings/{slug}-{code}/`; old addresses (Etsy ids, bare
    codes, renamed slugs) redirect through the build's `_redirects` (`astro.config.ts`); `product_old_ids` keeps every
    old id for good. In the sync job (`.github/workflows/sync-shop.yml`, every 6 h and on the panel's "Siteye gönder" /
    product save; the panel calls it by that file name):
    `scripts/translate-products.ts` translates English changed in the panel into es/tr/ar/ru (in D1, by text hash;
    a translation edited by hand in the panel is kept), then `scripts/sync-products.ts` writes the active readings
    and the reviews to `src/data/shop/{products,reviews}.json`, which `src/lib/shop.ts` reads.
  - **Reviews:** D1 `reviews` (migration 0013). The Etsy shop's 576 reviews were read from Etsy's API once, on
    2026-12-22, with each buyer's first name + initial ("Sarah M.") from the panel's orders, and kept for good (the
    user's choice, knowing Etsy's API terms ask for fresh or deleted data). The shop's rating is their average. The
    site will not gather reviews of its own (user's choice, 2026-12-27), so no review markup for search engines: Google forbids
    marking up ratings gathered on another site.
  - `scripts/sync-whop.ts` → `src/data/whop/plans.json`, in the same job (`WHOP_API_KEY`): one hidden Whop product
    and one-time plan per reading, priced at the site's sale price. Prices change only in the panel (reading price,
    sale); never edit a Whop price by hand. Plan in `docs/plan/odeme.md`.
  - `scripts/sync-fx.ts` → `src/data/fx/rates.json` (USD → menu currencies, keyless currency-api), in the same job.
    Only for estimates (below).
  - **Five currencies, fixed prices** (user's choice, 2026-12-25, #75; `src/config/pay.ts`, migration 0030): every reading, membership and flat
    discount has an amount of its own in USD, TRY, EUR, GBP and SAR, typed in the panel (Ürünler → Fiyat listesi). The visitor's country
    (Cloudflare's `/cdn-cgi/trace`; `?country=TR` in dev) says which is charged, everywhere else USD; a currency is on only when every reading
    and both memberships have a price in it (`PAY_LIVE`). Another currency chosen in the menu is only an estimate at the day's rate and says so
    (`[data-estimate]`); the checkout always shows what is charged. In the HTML a price is a list in `PAY_LIVE`'s order (`data-price`,
    `data-pay-price`; `site/currency.js`). Whop has a plan per currency and converts nothing (`adaptive_pricing_enabled` off). A flat coupon is one
    Whop code per currency (WELCOME5, WELCOME5TRY, …: `coupon_amounts`): the buyer writes the first, checkout sends the right one. A member
    stays in the currency they joined in, at the price they joined at (`tier_plans`). Notifications of a flat discount name no amount.
  - `scripts/generate-horoscopes.ts` → `src/data/horoscopes/daily.json`, daily (OpenAI), ahead: the file holds
    today and the two days after, and each page turns to the new day by itself at midnight (`NextDay.astro`), as GitHub
    starts scheduled jobs hours late (2026-12-23). A sign's day has four parts (overall, love, work and money, mood) and
    the day's best matches (`matchesOfDay()`, worked out, not written); each sign also has `/horoscope/{sign}/tomorrow/`.
    **The morning notification is suspended** (user's choice, 2026-12-30: poor words, costly to write; #85): `HOROSCOPE_PUSH` in `site.ts` false = no words written, not offered anywhere,
    and `push_auto` 'daily' off = none sent; the code stays. It has words of its own (user's choice, 2026-12-25; `push` in the same file, written in each language from that
    language's texts): a verdict of at most 40 characters after the member's first name (a guest's sign), then a catch of at most 65 that
    makes them open the text, clear at once to somebody who has not read it, on what nearly everyone lives (love, money, people, work),
    never selling things, courses or repairs (user's rule). A second reading refuses the absurd ones; a sign without good words gets none.
  After committing, each job calls `.github/workflows/deploy.yml`, which also runs on every push to `main`.
- **No Etsy** (user's rule, 2026-12-22): the site never calls Etsy's API, links to Etsy, loads Etsy's pictures or names a
  marketplace in its words, and nothing reads the panel's Etsy data (its D1 or OAuth token). Every picture is on
  img.wizyclub.com (R2) or in `src/assets/`. Etsy's trademark notice was taken out of the footer too (user's choice,
  2026-12-22: the site no longer uses Etsy's API).
- **Hosting:** Cloudflare Workers, static assets only (`wrangler.jsonc`, `public/_headers`), on wizyclub.com, in the same
  account as the private panel. Deployed only from GitHub Actions (`deploy.yml`, secrets `CLOUDFLARE_API_TOKEN`,
  `CLOUDFLARE_ACCOUNT_ID`). Never add Worker code (`main`) or `run_worker_first`: static asset requests are free and
  unlimited, Worker invocations count against the free-plan limits shared with the panel. Do not add Cloudflare D1
  either, for the same reason. Never touch the account's other Workers (`thedottiefamily`, ...), except the panel `psychicmien-panel` for the WizyClub mode below.
  The account is on Workers Paid since 2026-12-20; the static site still keeps no Worker code and no D1.
- **Members API (`api/`):** the one exception, a separate Worker `wizyclub-api` on api.wizyclub.com with its own
  `api/wrangler.jsonc`, its own D1 `wizyclub` (migrations in `api/migrations/`) and KV, and Cloudflare Email Sending
  from `noreply@mail.wizyclub.com` (no Resend). Plan: `docs/plan/uyelik.md`. Ported from Solimbic's accounts (repo
  `umittasdemir1/solimbic`, `handoff/psychicmien/README.md`); the account screens look exactly like Solimbic's
  (user's rule). Sign-in by emailed code, optional password, Google; birth date required (18+); delete account.
  Never touches the panel's D1 or token. Only signed-in visitors
  call it (a "signed in" marker cookie), so the static pages stay free. Open to all since 2026-12-20
  (`ACCOUNTS.enabled`); a change to what accounts collect must also change the privacy policy (`src/content/legal/*/privacy.md`).
  Tests: `npm run api:test` (`api/tests/`, on every migration in node:sqlite; `world.ts` is the shared stand-in for KV, email and Whop), run
  by `deploy-api.yml` before every deploy. A new table that holds something of a member's goes into the account export (`api/src/export.ts`,
  `GET /me/export`, "Verilerimi indir" in the account window) and into deleting the account; the tests check both.
  `npm run api:check` type-checks it (`api:types` regenerates the git-ignored `worker-configuration.d.ts`).
  Deployed by `.github/workflows/deploy-api.yml` (D1 migrations, then the Worker) when `api/` changes; its secrets live
  in Cloudflare (local copies in `.env.local`). The account screens are windows, not pages: `src/scripts/account/`
  (loaded only for a signed-in visitor or a tap on the menu's account card, by `src/scripts/site/account.js`),
  `src/styles/account.css`, words in `src/i18n/account.ts` (every language typed against English) served as
  `/data/account-{lang}.json`, settings and icons in `AccountKit.astro`. With `enabled` false, `?accounts=1` on any page
  shows them in that browser for private testing (`?accounts=0` hides them).
- **The panel's WizyClub mode** (user's choice 2026-12-21; decision D66 in the panel repo `umittasdemir1/etsy`, clone
  `/workspaces/etsy`, which has its own rules): a WizyClub logo button at the panel's top right swaps its tabs for
  WizyClub's. The panel binds `wizyclub` as `WIZY`: orders, refund requests (one-tap refund through Whop), members; next
  coupons and the site's products, managed there and separate from Etsy. The schema stays here (`api/migrations/`); the
  panel never migrates it, and a schema change here also updates the panel's `tests/fixtures/wizyclub-schema.sql`.
- **Where things live:** the page frame is `src/layouts/Base.astro` with its parts in `src/components/site/` (header,
  menu, search, footer, saved dialog); styles in `src/styles/`, one file per part of the site, imported in order by
  `global.css`; browser code in `src/scripts/` (`site/` runs on every page), loaded with `<script>import "…";</script>`
  so it is built once and cached. Keep `is:inline` only for what must run before the page paints (theme, section
  heights). Data the browser needs on every page goes in a hashed static file (`src/lib/saved-data.ts` →
  `/data/saved-{lang}.json?v=…`), not inline in each page.
- **Menus** (user's choice, 2026-12-22): three words, Readings, Astrology (daily horoscope, rising sign, compatibility, gift ideas, then the twelve signs folded under a row with a chevron; user's choice, 2026-12-29) and Explore (the guides; no page of
  its own), each with its list under a chevron: on hover in the header, folding open in the phone menu
  (`src/lib/nav.ts`). On phones a member's Orders and My coupons are not in the menu but in the account window (user's choice, 2026-12-27), in this order:
  Edit your profile, Orders, My coupons, Membership, Partner Program, Linked accounts, Agreements, Download my data; on wide screens they stay in the menu. Favorites and Cart show only their count there, no pictures (user's choice, 2026-12-27).
- **Footer** (user's choice, 2026-12-22): the legal pages under the logo, popular readings, daily horoscopes (the sun's sign first, then the most read) and
  Explore, each by what visitors open most in that language (`src/lib/popular.ts`), the newsletter as the last column, the social
  accounts' white icons under it (`SOCIAL` in `src/config/site.ts`, by language, `en` the main account; a network
  without an account shows its icon without a link; brand marks from Simple Icons in `src/assets/social/`, as Lucide has none) under "Follow us", which everybody sees, and "Contact us" with a letter under them, in the headings' style (on phones a row of its own under the lists; user's choice, 2026-12-29); on phones each list folds open under
  its heading (`src/scripts/site/footer.js`); the languages are a list opening
  upward at the bottom start corner. The order comes from Cloudflare Web Analytics' own page views of the last 28 days,
  read once a day in the sync job (`scripts/sync-popular.ts` → `src/data/popular.json`: the order only, no numbers).
- **Cart and checkout:** readings sold on the site (`cartPlan()` in `src/lib/whop.ts`) go in the cart
  (`src/scripts/site/cart.js`, at most 4 lines: Whop takes 40 metadata pairs; each quantity of a reading is 3 questions more and a longer reading, at most 3: `src/scripts/questions.js`, user's choice, 2026-12-24) and are paid together on
  `/{lang}/checkout/` (`src/scripts/checkout.js`, Whop Elements `items`). Only between a price change and its Whop sync
  can a reading not be bought; its page then says to try again in a few minutes.
- **Payment tests go to Whop's sandbox first** (user's rule, 2026-12-25): whatever it can show (cart, codes, sales, declined card, refund,
  membership) Claude tries there itself, with `WHOP_SANDBOX_KEY` (`.env.local`), `https://sandbox-api.whop.com/api/v1`, `environment: "sandbox"` in
  `WhopElements`, Whop's test cards and example.com buyers, in a separate copy of the repo with a local database: never the live key, plans or D1.
  Not there: Apple/Google Pay, real fees, payouts, the live key's permissions; only those are left to a real payment.
- **What a reading asks** (user's choice, 2026-12-25, #28): each reading has one of twelve ready forms (D1 `forms`, migration 0028: which of
  the five fields are required, optional or not asked, and their words in five languages) and may change it in the panel (Ürünler →
  "Müşteriye sorulacaklar": `products.form`, `form_fields`, `product_texts.form`, translated by the sync job). Read by `src/lib/forms.ts`
  from `src/data/shop/forms.json` and each reading's `form`. The questions are numbered boxes opened one by one
  (`src/scripts/question-boxes.js`, also in the cart), the same but may be left empty, one box, or none (for nothing asked or written, "Blind" is sent, hidden from the client); they travel as one text, "1. …\n2. …"
  (`joinQuestions()`). Wording (user's rule, 2026-12-25): never "up to 3" / "en çok 3" but kindly "you can ask 3 questions in this reading"; a PDF is never mentioned on the site (every reading is sent with one). The five field names never change and no sixth is added: carts, Whop's 40 pairs, orders and the panel read them.
- **A member's things live only in D1** (user's rule, 2026-12-20): favorites, cart, orders, coupons
  (`api/src/store.ts`; in the page only in memory, `src/scripts/site/member.js`). Never keep a copy of them in the
  browser. A guest's lists and cart stay in localStorage and move into the account at sign-in. Orders are written
  by Whop's webhook (`api/src/webhook.ts`); coupons are given in the panel's WizyClub mode.
- **A member's language** (user's rule, 2026-12-30): the language in the menu is only the screen's (`users.lang`); the one in their profile, asked
  for while joining (`users.contact_lang`), is that of everything we write to them: emails, notifications, the bell, the newsletter, their readings
  (`orders.lang`, set when paid). Always `COALESCE(contact_lang, lang)`, read when sending; a guest gets the site's.
- **Paid memberships** (open to all since 2026-12-25; plan `docs/plan/abonelik.md`): Plus and Premium, `MEMBERSHIPS` in `site.ts`; while
  `enabled` is false the pages exist only in `npm run dev` and nothing links to them. `/{lang}/membership/` (the plans, and a member's own part
  above them) and `/{lang}/membership/pay/?plan=`; words in `src/i18n/membership.ts`, `?demo=guest|free|plus|premium|late|leaving` shows
  made-up members in dev. Whop's form is one module for the cart and the membership (`src/scripts/whop-form.js`, `PayForm.astro`,
  `ConsentBox.astro`). A member's discount on other readings goes on by itself at checkout (a single-use code nobody sees; a coupon takes its
  place only when it gives more), shown in the cart and under a reading's price (`MemberPrice.astro`). No row in the menu: a member opens it from their account window, under "Edit your profile" (user's choice, 2026-12-25). Charged in the currency it began in; another plan starts at the next payment.
  Its emails (`api/src/membership-mails.ts`) are worked out from how the membership stands, whoever changed it, each sent once; a
  waiting reading, or one not added because of it, is also told on the phone and in the bell (`credit` in `push_auto`).
- **Partner programme** (user's choices, 2026-12-30, #36): `/{lang}/partners/` (words `src/i18n/partners.ts`, linked in the footer under the legal pages): a visitor writes their Whop username, `POST /partners/join`
  (`api/src/partners.ts`) makes them a Whop affiliate and gives their link, any page + `?a=<username>`. 15% (`PARTNERS` in `site.ts`, the same in `partners.ts`) of what the buyer paid, within 30 days (`source.js`, localStorage;
  sent as Whop's `affiliateCode` and as the sale's source, "partner|name|…"). Readings: the general rate on each Whop product (`sync-whop.ts`). Memberships: the first payment only, so no general rate on their
  product but a `first_payment` rule per partner and plan. Whop pays nothing for several different readings in one payment: the shop gets an email and the user pays that share by hand after 30 days.
- **The share button** (user's choices, 2026-12-30, #87): beside the heart on a reading's picture, only on the readings for now (`ShareDialog.astro`, `src/scripts/share.js`): on phones the phone's own
  share sheet over our window, elsewhere the window (copy, WhatsApp, Pinterest, X, Telegram). The link carries `utm_source=share` and, for a partner, their `?a=` (`share-link.js`); anybody else sees "Share and earn 15%".
  A member's partner name is in the account (`users.partner`, migration 0040; account window → "Partner Program", a switch: off, the name goes but links already shared go on earning), a guest's in their
  browser (`site/own-partner.js`) until they sign in.
- **The daily horoscope carousel** (user's choices, 2027-01-01, #80; `docs/plan/sosyal-otomatik.md`, part 11): four posts a day of five pictures (the user's cover, three signs, a page each, who we are), drawn by
  `scripts/make-horoscope-carousel.mjs` from `daily.json` and the site's own pictures, no AI call; `scripts/post-carousel.mjs` publishes them **at once** through Buffer: Instagram by itself, TikTok as a reminder on the user's phone (they add the
  music), not Pinterest (one picture a pin). Nothing is posted before the user has seen the pictures, caption, tags and music.
- **The membership page's cards** (user's choice, 2026-12-26): WizyFree, WizyPlus, WizyPremium, each listing all it holds with an icon (the site's own icon for the thing first);
  on phones the fullest first, one open at a time, the others folded to two features (`src/scripts/plan-cards.js`). In the words `**…**` marks what is bold.
  The same cards (`PlanCards.astro`), smaller, stand on the home page under the signs, the Compass Reading beside them (user's choice, 2026-12-29; `HomeMembership.astro`, `src/scripts/home-plans.js`).
- **Emails about an order** (user's rule, 2026-12-22: everything that should come by email does), each sent once
  (`sent_mails`, migration 0016): to the buyer in their site language (order received, refund request received,
  refund made; the panel sends the reading, a turned-down refund request) and to `orders@wizyclub.com` in Turkish
  (new order, refund, dispute; the panel: a reading not written, an order past the delivery promise). `api/src/mails.ts`
  and the panel's `src/lib/wizy/{delivery,mails}.ts`; the shared look is `frame()` in `api/src/email.ts`. The order and the
  membership payment emails carry the payment details (`api/src/receipt.ts`; amount, tax, card, statement name, Whop as seller), called
  "Payment details", never "receipt": Whop's own customer emails are all off (user's choice, 2026-12-25;
  Whop dashboard → Settings → Checkout → Member emails), so whatever a buyer must be told, we send. A promise
  in an email must match the delivery and refund policies.
- **Guides** (2026-12-22): tarot card meanings (`/{lang}/tarot-cards/`, `/{lang}/tarot-cards/{card}/`; all 78 cards since
  2026-12-23: numbers and slugs in `guides-source.ts`, names and yes-or-no answers in `src/data/tarot.ts`; the free draw uses the 22 majors, about one in three reversed, with a text for every place a card can fall in: `src/data/draw/{lang}.json`, `scripts/write-draw.ts`; yes-or-no answers follow the published majority, never our own idea: `docs/icerik/tarot-evet-hayir.md`), the zodiac
  profile on each sign page, the Turkish coffee guide and symbol dictionary (`/{lang}/coffee-reading/`, `…/symbols/`) and
  the "which reading" quiz (`/{lang}/which-reading/`). Their words are in `src/data/guides/{lang}.json`, written once by
  `npm run gen:guides` (English, then translated; a part already there is kept) and edited by hand since; what does not
  change with the language (slugs, zodiac facts, quiz weights, the English page words) is in `src/lib/guides-source.ts`.
- **Astrology pages** (user's choice, 2026-12-29): one row of tabs (`AstrologyTabs.astro`, written exactly as the free tarot's kinds of reading: the same letters, line and fading) on the home page's
  "Astrology" part, `/horoscope/` and three pages of their own: `/{lang}/rising-sign/` (the ascendant worked out in the browser, nothing sent or kept: `src/scripts/ascendant.js`,
  checked by `node scripts/check-ascendant.mjs`; cities from GeoNames, CC BY 4.0, credited in the data file itself (`source`), not on the page (user's choice), `src/data/cities.json`, made by `scripts/make-cities.mjs`, loaded as
  `/data/cities-{lang}.json` only at the birthplace box), `/{lang}/zodiac-compatibility/` with a page for each of the 78 pairs (`…/aries-leo/`, the earlier sign first; the verdict
  follows the aspect between the signs, `aspectOf()`, never a made-up percentage) and `/{lang}/zodiac-gifts/`. Texts: `src/data/sign-guides/{lang}.json`, written by Claude, edited by hand;
  addresses and English page words in `src/lib/sign-guides-source.ts`. Laid out as the Explore pages (coffee, dreams): picture, breadcrumb, title and text in the middle, then one column.
- **Dream dictionary** (2026-12-22): `/{lang}/dream-meanings/` (search box over every dream, `/data/dreams-{lang}.json`),
  a page per first letter (`/{lang}/dream-meanings/{letter}/`, the letter in lower case in that language) and a page of
  its own for each of the most searched dreams (`/{lang}/dream-meanings/{id}/`). The list (`src/data/dreams/list.json`:
  ~1,200 dreams, English ids, `featured` in order) was chosen from Miller's 1901 dream book (CC0 copy, as a list of
  subjects only) and Google's search suggestions in the five languages; every text is our own, in
  `src/data/dreams/{lang}.json` (page words in `src/lib/dreams-source.ts`). Since 2026-12-28 they are rewritten as real traditional interpretations by Claude,
  not by `gen:dreams`: follow `ruyalar.md`, with `scripts/dreams.mjs` (`written` in `list.json` holds the done ones). Letters and order: `src/lib/alpha.ts`, shared with the coffee symbols.
  **Wizy, the dream chat** (2026-12-22): a round WizyClub button at the bottom end corner of every page but bare ones,
  opening a chat window (`src/components/site/DreamChat.astro`, `src/scripts/site/dream-chat.js`, `dream-chat.css`;
  `[data-dream-chat-open]` opens it; on the dream pages it opens by itself on wide screens, a bubble invites on phones,
  once per visit) → `POST /dream` on the members API (`api/src/dream.ts`; who Wizy is and how it talks: `api/src/wizy.ts`, checked with long simulated talks before a change goes out; `DREAM_MODEL` in `api/wrangler.jsonc`, secret
  `OPENAI_API_KEY`). The name is only "Wizy", nothing under it; it greets as "Wizy, WizyClub's AI
  assistant" (user's choice, 2026-12-22). The minus shrinks the window and keeps the talk, the cross ends it, a click on the page does
  neither. It answers small talk naturally, writes with "…" first and long answers in a few bubbles,
  greets a member by first name and asks a guest theirs. One dream read a day per member (KV marker, 2 days; small talk
  does not use it), after it Wizy talks on but reads nothing more; 200 messages a day. A guest gets 100 messages a day (counted in the
  browser; 400 per IP in the API) and the same free talk; when a dream comes up it says at once that it
  cannot read it, why (terms of use and privacy policy: members only, a dream is personal) and that joining is free
  (user's rule); it never brings up membership otherwise. The talk lives only in the open page, sent
  along with each message (last 24), never stored or logged.
- **Newsletter without an account** (2026-12-22): the footer form (hidden for members) → `POST /news/subscribe`
  (`api/src/news.ts`, D1 `subscribers`, migration 0017): a confirmation email, then `GET /news/confirm`; `/news/leave`
  (GET or one-click POST) deletes the address and keeps the choice in `consents`; unconfirmed addresses go after 30
  days. **One list** (user's rule, 2026-12-22): `subscribers` also holds every member whose newsletter switch (account →
  contact preferences, `users.news`) is on; form, switch, sign-up, the emailed links and deleting the account all change
  both together (`setList` in `api/src/news.ts`, migration 0018), and the browser remembers it (`newsletter.js`). Landing page `/{lang}/newsletter/?s=on|off|bad`. Every newsletter must carry its `/news/leave?t=` link.
  Newsletters (2026-12-26, #26) are written in the panel (WizyClub mode → Bülten: table `newsletters`, migration 0032) and sent by the
  minute cron, `api/src/newsletter.ts`: 40 a minute, each reader in their language, never twice; at Cloudflare's sending limit the rest waits.
- **Emails asked for one by one** (user's choices, 2026-12-26): the weekly horoscope (#43, `api/src/weekly.ts`, `users.weekly`; Mondays from 08:00 Türkiye, texts
  written from Thursday by `scripts/generate-weekly.ts` → `weekly.json` → `/push/weekly-{lang}.json`; its own switch in the account and its own signed leave link, apart
  from the newsletter) and the checkout reminder for a guest (#73, `api/src/remind.ts`, `cart_reminders`: one email 3 hours later unless paid, a day apart, gone in 7 days).
- **Readings kept for the member** (#42, 2026-12-26): the panel writes what it emails to `order_texts` (members' orders only); open on the order's page for 30 days,
  as the privacy policy says, then deleted at night.
- **The cancel screen's offer** (#74, 2026-12-26): once per member, `OFFER` (20) percent off the next payment (`POST /membership/stay`, a single-use Whop code put on the
  membership); cancelling stays one tap away beside it. **Installs** (#61): the app's first opening on a device, `POST /app/open` → `installs`.
- **Where a sale came from** (2026-12-26, #72): `src/scripts/site/source.js` keeps the visit's first link or site ("instagram|bio|yaz": `utm_source`,
  `utm_medium`, `utm_campaign`, or the referring site, "direct") in the tab's sessionStorage; it goes with the payment as Whop metadata
  `source` to `orders.source` / `memberships.source` (migration 0031), the shop's email and the panel. Every link we share carries `utm_source`.
- **Notifications** (user's choice, 2026-12-24): Web Push without a library (`api/src/webpush.ts`, the same file as the panel's
  `src/lib/push/webpush.ts`; change both). Each kind has its own black-and-white switch (`.push-box` in `PushDialog.astro`,
  `src/scripts/site/push.js`, any `[data-push-open]`; migration 0022), never asked by itself: sales, coupons, news, a member's orders, and their sign's horoscope at 07:30 their
  time; a member's stand in the account → Contact preferences (the box is moved there), a guest's in the window, both opened from the bell (no row in the menu: user's choice); the first one turned on asks the browser, the last one off deletes the device
   (`/push/horoscope-{lang}.json`), and a member's own order and coupon news. `public/sw.js` only shows them. The members API's
  minute cron sends (`api/src/push.ts`, `npm run api:test`; tables `push_*`, migration 0019); what goes out and which automatic
  ones are on is set in the panel's WizyClub mode → Bildirimler. A panel one can go at everybody's own clock (`local`, `sendLocal`), a sale's or told coupon's
  last day is told by a switch (`last`, `planLast`), the automatic ones are counted by day (`push_counts`; migration 0025); a kind is offered where it matters by a button with `data-push-for`, gone once it is on. The shop's own notices (orders, refunds) go to the panel's app,
  never to WizyClub's. A sale's or coupon's notification carries what it takes off as its large and small picture, written as in "My coupons"
  (`offPicture()`, `src/pages/push/off/`; whole amounts 1 to 100). **The bell** in the header
  (2026-12-24, `NotesDialog.astro`, `src/scripts/site/notes.js`) shows the unread count, as the cart, and lists them in a side panel: a
  member's from the account with their other things (`api/src/notes.ts`: what the panel sent them and their own news, 30 days, open offers only, and their latest daily horoscope for a day: `daily_notes`, migration 0023;
  read until `users.notes_seen_at`, migration 0020, or one by one by the phone's own "Mark as read" button, which stands with "Open" under every notification (`public/sw.js`, not on iPhones); one deleted or marked as unread is in `note_marks`, migration 0021), a guest's as this browser was
  sent them (kept by `public/sw.js`). User's choices: every row the same height, a longer text ends in "…" and opens whole in its own window; slid aside on
  phones, under the mouse on the web, a row shows mark-as-unread and delete (on phones the top row leans aside and back at opening, until the visitor has slid one); the picture is always a round-cornered square of what it is about (the
  type's medallion, the reading's own picture, a discount's red figures alone, at one size, no box behind them). **The logo stands in the middle of the header at every width.** A new key pair (`PUSH_KEY` in `site.ts`, `VAPID_*` of the API) would silence every device.
- **The app** (2026-12-24): the menu's button (phones: under Explore; wide screens: last) with the app's icon, "Get the app" and the marks of Google, Apple and Microsoft (`MenuApp.astro`, user's choice; the app installs from the site, it is in no store yet; `[data-app-get]`, `src/scripts/site/app.js`, `AppDialog.astro`) asks the browser to install the site, or shows the steps
  by hand (iPhone, Safari, Firefox); hidden inside the installed app.
  Five seconds after the site opens a card at the top end corner offers the same (`AppCard.astro`), with the app's screens under "More"
  (`src/assets/app/`, `scripts/make-app-shots.mjs`): once a visit, closed for a day (user's choice: not longer), not where it is installed or cannot be; `?app=1` shows it at once.
- **Brand name** lives only in `src/config/site.ts`.
- **Sale and coupons:** set only in the panel's WizyClub mode → İndirimler ve kuponlar (panel decision D67; WizyClub's
  D1 tables `sales`, `campaigns`, `coupons`). The sync job (`scripts/sync-shop.ts`) writes the sale in force to
  `src/data/shop/sale.json` (read by `SALE` in `src/config/site.ts`) and `sync-whop.ts` prices the Whop plans from the same
  file in the same run; a sale goes out only together with its Whop prices, so the price shown is the price charged.
  **One reading's own sale** (2026-12-25, #28; `sales.product_id`, migration 0029; `readings` in sale.json): beside the shop's, never on top of it; the
  reading sells at the lower price (`saleOn()` in `site.ts`). The announcement bar and the sale notifications speak only of the shop's sale.
  A sale has a name and is a percent or a flat amount (one per currency) off each reading (`SALE.type`, `saleCut()` in `site.ts`, used by
  the site and the Whop prices alike). Every price shows the full price struck through and the sale price beside it; the
  announcement text uses `{off}`. Checkout refuses a code that would leave less than the least charge (`MIN_CHARGE`, about $1; Whop cannot charge it).
  A coupon row is known by its Whop promo id (`coupons.whop_id`, migration 0014), not its code: an ended code's name can be made again, never two live ones. A coupon is on top of the sale or off the full price (`coupons.stack`, migration 0009): each reading also has a
  full-price Whop plan (`fullPlan` in plans.json, `fp` in the reading data), paid only with such a code and only when it
  beats the sale price.
  Coupons are also given by themselves (2026-12-24, panel D81, migration 0026): a cart left waiting (`users.cart_at`), a birthday, a long absence; rules and
  switches in the same panel page, the codes and emails by the panel's cron, the email only to the newsletter list.
  The site's sale is separate from the Etsy shop's (user's choice, 2026-12-21). Coupons: public codes, or a unique
  single-use code per member of a group; a member's own coupons work at checkout at once (from the account), public
  ones once the sync has run; `?code=` on any page is applied at checkout (`src/scripts/site/promo-link.js`). The panel's
  "Siteye gönder" runs the sync (`GITHUB_SYNC_TOKEN` in the panel), and so does the panel's minute cron at a sale's start
  and end minute (set to the minute in the panel; `until` in sale.json is that moment); otherwise it runs every 6 h and at
  00:01 Türkiye.
- **Icons:** Lucide only, via `@lucide/astro` with per-icon imports (`import Star from "@lucide/astro/icons/star"`).
  No emoji or text glyphs (→ ★ ⚡) as icons. Never Sparkles or a four-pointed sparkle shape: a star is always `Star` (user's rule, 2026-12-26). No arrow icons on buttons or links (exceptions, asked for: the
  announcement link shows a move-right arrow on mouse hover; on the home page the tarot's closing button shows
  chevrons-down, hopping gently, as it scrolls down to the readings).
- **The Wizy swirl** ("Wizy kıvrımı", user's style, 2026-12-26): the logo's swirl in seven colours, red → orange → yellow → green → blue →
  purple → pink from its tail to its top, `src/components/Swirl.astro` (`<Swirl size={24} />`). It is the Compass Reading's own sign, wherever it is named with an icon; the icons beside it stay black.
  `SwirlRays.astro` (`<SwirlRays />`, no settings; `swirl-rays.css`) is the large drawing, on the membership page only (on the home page the swirl is written into the "See the details" button after a light in its colours has run round it twice, once each time the page is opened: `SwirlLink.astro`; user's choice, 2026-12-29): the site's icons scattered around the swirl in its colours, no box behind them, on thin lines that fade out; they drift slowly with their lines (`src/scripts/swirl-rays.js`). The colours: `src/lib/spectrum.ts`.
- **Illustrations:** masters in `src/assets/banners/` (wide banners, WebP 2172 px, named after the page that shows them:
  `love.webp` on /readings/love/, `horoscope.webp` on /horoscope/) and `src/assets/spots/` (small objects, WebP ≤ 900 px,
  scattered at page edges by `Spot.astro`) and `src/assets/medallions/` (round medallions, WebP 600 px, named after the
  reading type: the type choice on All Categories; the PNG originals stay local, git-ignored). Pages use them only
  through `astro:assets` (`Banner.astro`, `Spot.astro`, `<Image>`),
  which build the sizes a screen loads; never link the masters directly.
- **Voice** (user's rule, 2026-12-23): realistic and direct, never a feel-good text: a hard card, sign or day stays hard,
  few hedges, no comforting endings. Every writing script starts from `scripts/lib/voice.ts`.
- **Sign pictures** (2026-12-23): the signs, elements, qualities and planets are round illustrations in the tarot deck's
  style, `src/assets/signs/` through `SignArt.astro`.
- **One screen per section:** on every page and device, each top-level section of `<main>` is at least one screen tall,
  its content centred and sized to the screen (`src/styles/sections.css`; `--chrome`/`--bar` measured in
  `Base.astro`). An inner page's heading and its first content share the first screen in a `<div class="screen">`.
  Longer content may grow past one screen; scrolling stays free (no scroll snap). Parts that open later open smoothly.
  Exception (user's choice, 2026-12-19): the home page's free tarot and the popular readings under it are only as tall
  as their content, so no empty room stands between them.
  Exception (user's choice, 2026-12-20): the home page's reviews band (red) is only as tall as its content.
  Exception (user's choice, 2026-12-22): so are the home page's parts under it (signs, Meet Mien, questions:
  `.home-part`), one gap apart; only its hero still fills the screen.
  Exception (user's choice, 2026-12-26): so are a sign page's last parts (its readings, the other signs), with the same `.home-part`; and the membership page's parts under its plans.
  A guide ends the same way (user's choice, 2026-12-29: no dark card): `ReadingsPart.astro`, a heading, a line and four reading cards, the page's own type first, on the
  sign, tarot card, coffee and dream pages.
- **One gap** (user's rule, 2026-12-22): on every inner page the parts that follow one another (breadcrumb, title, text,
  search box, letters, lists, a guide's parts) stand the same distance apart: `--rhythm` in `src/styles/rhythm.css`
  (loaded last). Never give a part its own gap; only a heading and its text stay closer. Cards of one list are all one
  size on every screen, never cut and never one longer than the others. Letter indexes and the most searched dreams are one
  row (`Strip.astro`), as wide as the content under it, fading out with a chevron on each side that has more.
- **Never cut letters:** descenders (g, y, p, j) and accents must always show whole. A one-line text that ends in "…" uses
  `overflow-x: clip` (with `white-space: nowrap; text-overflow: ellipsis`), never `overflow: hidden`, which cuts below the
  line box; a multi-line clamp keeps a line height that leaves room for them.
- **The page stays still behind a window** (user's rule, 2026-12-24): while a dialog or side panel is open only it scrolls (`src/scripts/site/hold-page.js`; a dialog made in
  the browser calls `holdPage()` itself). No native drop-down lists in them: choices are pills, as the languages and the twelve signs.
- **Back to the top** (user's choice, 2026-12-26): a round chevron-up button over Wizy's, on every page but bare ones, once one screen down (`ToTop.astro`).
- **Logo:** `public/images/logo-light.svg` (light backgrounds) and `logo-dark.svg` (dark); the favicon is its swirl.

## Commands

```bash
npm run dev            # local dev server
npm run build          # static build into dist/
npx wrangler deploy    # deploy dist/ (normally done by CI; needs CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID)
npx astro check        # type check
npm run sync:products  # readings and reviews from D1; needs CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID
npm run sync:fx        # exchange rates, no key
npm run gen:horoscopes # needs OPENAI_API_KEY, OPENAI_MODEL
```
