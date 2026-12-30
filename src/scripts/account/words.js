// The account screens' settings, from the page's <template id="account-kit"> (src/components/site/AccountKit.astro), and
// their words in the page's language, from /data/account-{lang}.json (src/lib/account-data.ts), kept by the browser.
const kit = document.getElementById("account-kit");

/** The members API (api/, api.wizyclub.com) and Turnstile's public key (empty: no person check). */
export const API = kit.dataset.api;
export const TURNSTILE_KEY = kit.dataset.turnstile;
/** The accounts a member can sign in with or link, those switched on (ACCOUNTS.providers): [id, name, logo]. */
export const PROVIDERS = [["google", "Google", "/images/brand/google-g.svg"], ["facebook", "Facebook", "/images/brand/facebook.svg"], ["microsoft", "Microsoft", "/images/brand/microsoft.svg"]]
  .filter(([p]) => kit.dataset.providers.split(" ").includes(p));
/** The page's language ("en", "tr", …), for the API, and its tag for dates and country names. */
export const LANG = kit.dataset.lang;
export const LOCALE = document.documentElement.lang;
/** The site's languages: [code, name, flag picture], for "Contact language". */
export const LANGS = JSON.parse(kit.dataset.langs);
/** The legal pages ({ page: { url, name } }) and the texts accepted at sign-up ("terms/tr/2026-12-18 privacy/…"). */
export const LEGAL = JSON.parse(kit.dataset.legal);
/** The membership page (its address and name), or null while memberships are off. */
export const MEMBERSHIP = JSON.parse(kit.dataset.membership ?? "null");
/** The partner programme: its page, the home page a link starts from, the share in words ("15%"). */
export const PARTNER = JSON.parse(kit.dataset.partner);
/** The orders page (its address and name) and the name of the coupons' side panel. */
export const ORDERS = JSON.parse(kit.dataset.orders);
export const COUPONS = kit.dataset.coupons;

let words = {};
export const ready = fetch(kit.dataset.words).then((r) => r.json()).then((j) => { words = j; });

/** The words for a key, with {values} filled in. */
export const t = (key, values) => {
  const out = words[key] ?? key;
  return values ? out.replace(/\{(\w+)\}/g, (all, k) => String(values[k] ?? all)) : out;
};
/** Whether there are words for a key (the API's problem codes). */
export const has = (key) => key in words;
