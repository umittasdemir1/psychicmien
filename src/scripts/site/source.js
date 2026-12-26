// Where this visit came from, for the shop to see which link brought a sale (#72): the utm_ words of the link, else the
// site that sent the visitor. Kept for this visit only (sessionStorage), never sent anywhere but with a payment:
// checkout.js and membership-pay.js put it in the payment's metadata, Whop's webhook in the order. A later link with
// utm_ words takes the place of the first; coming back from a sign-in or a payment page does not.
const KEY = "wz_from";
const clean = (s) => (s ?? "").trim().toLowerCase().replace(/[^\p{L}\p{N} ._-]/gu, "").slice(0, 60);
/** The sites visitors come from, by a part of their address. */
const SITES = [
  [/(^|\.)instagram\.com$/, "instagram"], [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/, "facebook"], [/(^|\.)threads\.(net|com)$/, "threads"],
  [/(^|\.)tiktok\.com$/, "tiktok"], [/(^|\.)(pinterest\.[a-z.]+|pin\.it)$/, "pinterest"], [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"],
  [/(^|\.)(x\.com|twitter\.com|t\.co)$/, "x"], [/(^|\.)(t\.me|telegram\.(org|me))$/, "telegram"], [/(^|\.)(whatsapp\.com|wa\.me)$/, "whatsapp"], [/(^|\.)reddit\.com$/, "reddit"],
  [/(^|\.)(chatgpt\.com|openai\.com)$/, "chatgpt"], [/^gemini\.google\.com$/, "gemini"], [/(^|\.)perplexity\.ai$/, "perplexity"], [/^copilot\.microsoft\.com$/, "copilot"],
  [/^mail\.google\.com$|(^|\.)(outlook\.(com|live\.com)|mail\.yahoo\.com|mail\.ru)$/, "email"],
  [/^accounts\.google\.com$|(^|\.)(whop\.com|paypal\.com)$/, null], // a sign-in or a payment, not where they came from
  [/(^|\.)google\.[a-z.]+$/, "google"], [/(^|\.)bing\.com$/, "bing"], [/(^|\.)(yandex\.[a-z.]+|ya\.ru)$/, "yandex"], [/(^|\.)duckduckgo\.com$/, "duckduckgo"], [/(^|\.)yahoo\.[a-z.]+$/, "yahoo"],
];

/** "source|medium|campaign" of an address and the page before it, empty ends left out; null when they name nothing. */
export function sourceOf(href, referrer = "") {
  const url = new URL(href), q = url.searchParams;
  let source = clean(q.get("utm_source"));
  const host = (() => { try { return new URL(referrer).hostname; } catch { return ""; } })();
  if (source.includes(".") || !source) {
    const from = source || (host === url.hostname ? "" : host);
    const known = SITES.find(([re]) => re.test(from));
    source = known ? known[1] ?? "" : from.replace(/^www\./, "");
    if (!source) source = q.has("fbclid") ? "facebook" : q.has("ttclid") ? "tiktok" : q.has("gclid") ? "google" : "";
  }
  if (!source) return null;
  return [source, clean(q.get("utm_medium")), clean(q.get("utm_campaign"))].join("|").replace(/\|+$/, "");
}

try {
  const link = new URL(location.href).searchParams.has("utm_source");
  if (link || sessionStorage.getItem(KEY) === null) sessionStorage.setItem(KEY, sourceOf(location.href, document.referrer) ?? "direct");
} catch {
  /* storage off: the order just does not say */
}

/** This visit's source, or null when it is not known. */
export function visitSource() {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}
/** The same for Whop's own sales report (its `attribution`). */
export function attribution() {
  const [utmSource, utmMedium, utmCampaign] = (visitSource() ?? "").split("|");
  return utmSource ? { utmSource, ...(utmMedium && { utmMedium }), ...(utmCampaign && { utmCampaign }) } : undefined;
}
