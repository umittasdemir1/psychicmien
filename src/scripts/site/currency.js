// Currency. What a visitor pays in follows the country they are in (src/config/pay.ts): every [data-price] holds the price
// in each currency the shop sells in, and the one of that country is shown and charged ([data-pay-price]: never shown in another). Another currency chosen in the
// menu only changes what is shown: an estimate at the day's rate, with a line that says so ([data-estimate]). The page is
// built in dollars. Both changes are announced as "wizy:currency".
import { el, menu } from "./dom.js";

const KEY = "wizy.currency", COUNTRY = "wizy.country";
const { pay: PAY, countries, min, rates } = JSON.parse(document.getElementById("pay-data").textContent);
const locale = document.documentElement.lang;
const rows = [...menu.querySelectorAll("[data-currency]")];
const kept = (store, key) => { try { return store.getItem(key); } catch { return null; } };
const keep = (store, key, value) => { try { value == null ? store.removeItem(key) : store.setItem(key, value); } catch {} };
const payOf = (country) => (PAY.includes(countries[country]) ? countries[country] : "USD");

let paid = payOf(kept(localStorage, COUNTRY)); // where the visitor was last time, until this visit's answer is here
let chosen = kept(localStorage, KEY);
if (!rates[chosen]) chosen = null;
const shown = () => chosen ?? paid;

const holdSign = (s) => s.replace(/[A-Z]\$/g, "$&\u200e"); // as in src/config/site.ts
const format = (n, currency) => holdSign(new Intl.NumberFormat(locale, { style: "currency", currency, currencyDisplay: "narrowSymbol", ...(n === 0 && { minimumFractionDigits: 0 }) }).format(n)); // ₺, €, … not TRY, EUR; nothing is "₺0"
const convert = (n, to) => (to === paid ? n : (n / rates[paid]) * rates[to]);

/** The currency charged here ("USD", "TRY", …), and the least a payment can be in it. */
export const payCurrency = () => paid;
export const minCharge = () => min[paid];
/** The currency shown. */
export const currencyCode = shown;
/** Of a list of prices (src/lib/shop.ts, priceList), the one charged here. */
export const payPrice = (list) => list[PAY.indexOf(paid)];
/** An amount in the currency charged, as shown to the visitor: in the currency they chose. */
export const money = (n) => (n == null ? "—" : format(convert(n, shown()), shown()));
/** The same as it will be charged, whatever was chosen: at the checkout. */
export const payMoney = (n) => format(n, paid);
/**
 * An amount as a coupon's big figure, split into its parts (the number, and the sign to show smaller): whole when it is an
 * estimate or has no cents ("₺215", "$5", "$4.50").
 */
export const moneyParts = (n) => {
  const v = convert(n, shown());
  const whole = shown() !== paid || Number.isInteger(Math.round(v * 100) / 100);
  return new Intl.NumberFormat(locale, { style: "currency", currency: shown(), currencyDisplay: "narrowSymbol", minimumFractionDigits: 0, maximumFractionDigits: whole ? 0 : 2 }).formatToParts(whole ? Math.round(v) : v).map((p) => ({ ...p, value: holdSign(p.value) }));
};

// A reading's price in the lists the scripts draw (search, favorites): during a sale, the full price struck
// through, then the sale price, then the discount ("-20%"), which only phones show, in the search card, in place of
// the full price (as the review cards).
const pct = new Intl.NumberFormat(locale, { style: "percent", signDisplay: "always" });
export const priceNodes = (d) => [
  d.was != null ? el("s", { class: "price-was" }, money(d.was)) : null,
  el("span", { class: "price-now" }, money(d.now)),
  d.was ? el("span", { class: "price-off" }, pct.format(-Math.round((1 - d.now / d.was) * 100) / 100)) : null,
];

/** What a flat coupon takes off, in the currency charged; one with no amount of its own there cannot be used (`own` false:
 * its worth is only shown). */
export const flatOff = (c, own = false) => {
  const of = (c.currency ?? "usd").toUpperCase();
  return of === paid ? c.amount : c.amounts?.[paid] ?? (own ? 0 : (c.amount / rates[of]) * rates[paid]);
};
/** An amount in a currency of its own: a payment already made. */
export const inCurrency = format;

const names = new Intl.DisplayNames([locale], { type: "currency" });
function apply() {
  const code = shown(), estimate = code !== paid;
  document.querySelectorAll("[data-price]").forEach((n) => { n.textContent = money(payPrice(JSON.parse(n.dataset.price))); });
  document.querySelectorAll("[data-pay-price]").forEach((n) => { n.textContent = payMoney(payPrice(JSON.parse(n.dataset.payPrice))); });
  document.querySelectorAll("[data-estimate]").forEach((n) => {
    n.textContent = n.dataset.estimate.replace("{currency}", `${names.of(paid)} (${paid})`);
    n.hidden = !estimate;
  });
  rows.forEach((r) => {
    const on = r.dataset.currency === code;
    r.classList.toggle("on", on);
    r.setAttribute("aria-pressed", String(on));
  });
  const flag = rows.find((r) => r.dataset.currency === code).dataset.flag;
  menu.querySelectorAll("[data-cur-flag]").forEach((img) => { img.src = flag; });
  menu.querySelectorAll("[data-cur-code]").forEach((n) => { n.textContent = code; });
  const card = menu.querySelector('[data-open="cur"]');
  card.setAttribute("aria-label", `${card.dataset.curLabel}: ${code}`);
  document.dispatchEvent(new Event("wizy:currency"));
}

/** Choose a currency (the menu's rows, and a signed-in member's own on a new browser): kept here, shown at once. The one
 * charged is no choice: it goes on following the country. */
export const chooseCurrency = (code) => {
  chosen = code === paid || !rates[code] ? null : code;
  keep(localStorage, KEY, chosen);
  apply();
};
/** What the visitor chose themselves, or null. */
export const chosenCurrency = () => chosen;

if (shown() !== "USD") apply();
rows.forEach((r) => r.addEventListener("click", () => chooseCurrency(r.dataset.currency)));

/** The country, as Cloudflare sees this visit (its own /cdn-cgi/trace: no Worker, nothing stored). Asked once a visit. In
 * `npm run dev`, ?country=TR stands in for it. */
async function country() {
  if (import.meta.env.DEV) return new URLSearchParams(location.search).get("country") ?? kept(sessionStorage, COUNTRY) ?? "US";
  const now = kept(sessionStorage, COUNTRY);
  if (now) return now;
  const res = await fetch("/cdn-cgi/trace", { signal: AbortSignal.timeout(4000) });
  return /^loc=([A-Z0-9]{2})$/m.exec(res.ok ? await res.text() : "")?.[1] ?? null;
}
/** Settled once the currency charged is known for this visit; without an answer it stays the last known one, or dollars. */
export const payReady = country().then((c) => {
  if (!c) return;
  keep(sessionStorage, COUNTRY, c);
  keep(localStorage, COUNTRY, c);
  if (payOf(c) === paid) return;
  paid = payOf(c);
  if (chosen === paid) { chosen = null; keep(localStorage, KEY, null); }
  apply();
}).catch(() => {});
