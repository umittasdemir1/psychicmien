// Currency: Etsy prices are in US dollars; the chosen currency converts every [data-usd] amount with the day's rates
// (built into the page, #fx-rates). The choice is kept in this browser. A change is announced as "wizy:currency".
import { el, menu } from "./dom.js";

const KEY = "wizy.currency";
const rates = JSON.parse(document.getElementById("fx-rates").textContent);
const locale = document.documentElement.lang;
const rows = [...menu.querySelectorAll("[data-currency]")];
let cur = "USD", fmt = new Intl.NumberFormat(locale, { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol" });

export const money = (usd) => (usd == null ? "—" : fmt.format(usd * rates[cur]));
/**
 * An amount as a coupon's big figure, split into its parts (the number, and the sign to show smaller): in the chosen
 * currency, whole when it is not in dollars ("₺215", "$5", "$4.50").
 */
export const moneyParts = (usd) => {
  const v = usd * rates[cur];
  const whole = cur !== "USD" || Number.isInteger(Math.round(v * 100) / 100);
  return new Intl.NumberFormat(locale, { style: "currency", currency: cur, currencyDisplay: "narrowSymbol", minimumFractionDigits: 0, maximumFractionDigits: whole ? 0 : 2 }).formatToParts(whole ? Math.round(v) : v);
};
/** The chosen currency's code ("USD", "TRY", …). */
export const currencyCode = () => cur;

// A reading's price in the lists the scripts draw (search, favorites): during a sale, Etsy's price struck
// through, then the sale price, then the discount ("-20%"), which only phones show, in the search card, in place of
// Etsy's price (as the review cards).
const pct = new Intl.NumberFormat(locale, { style: "percent", signDisplay: "always" });
export const priceNodes = (d) => [
  d.was != null ? el("s", { class: "price-was" }, money(d.was)) : null,
  el("span", { class: "price-now" }, money(d.usd)),
  d.was ? el("span", { class: "price-off" }, pct.format(-Math.round((1 - d.usd / d.was) * 100) / 100)) : null,
];

const apply = (code) => {
  if (!rates[code]) code = "USD";
  cur = code;
  fmt = new Intl.NumberFormat(locale, { style: "currency", currency: code, currencyDisplay: "narrowSymbol" }); // ₺, €, … not TRY, EUR
  document.querySelectorAll("[data-usd]").forEach((n) => { n.textContent = money(Number(n.dataset.usd)); });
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
};

/** Choose a currency (the menu's rows, and a signed-in member's own on a new browser): kept here, shown at once. */
export const chooseCurrency = (code) => {
  try { localStorage.setItem(KEY, code); } catch {}
  apply(code);
};

let saved = null;
try { saved = localStorage.getItem(KEY); } catch {}
if (saved && saved !== "USD") apply(saved);
rows.forEach((r) => r.addEventListener("click", () => chooseCurrency(r.dataset.currency)));
