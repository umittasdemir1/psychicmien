// The cart reminder (CartReminder.astro): when a visitor comes to a page with readings already in the cart, a small
// card reminds them a few seconds later, once a session. It waits while a window or the menu is open, leaves when
// the cart opens or empties, and a close keeps it away for the rest of the session.
import { menu } from "./dom.js";
import { money } from "./currency.js";
import { cartGet, cartReady, openCart } from "./cart.js";
import { data } from "./saved.js";

const box = document.querySelector(".cart-remind");
const SEEN = "wizy.cartRemind";
const DELAY = 4000;
const seen = () => { try { return sessionStorage.getItem(SEEN) === "1"; } catch { return false; } };
const markSeen = () => { try { sessionStorage.setItem(SEEN, "1"); } catch {} };

// `?remind=1` on any page shows the card at once, every time, for a look at it (with a reading of the shop when the
// cart is empty); nothing is saved.
const preview = new URLSearchParams(location.search).get("remind") === "1";
const linesOf = () => {
  const lines = cartGet().filter((l) => data[l.id]);
  if (lines.length || !preview) return lines;
  const id = Object.keys(data).find((k) => data[k].plan) ?? Object.keys(data)[0];
  return id ? [{ id, qty: 1 }, { id, qty: 1 }] : [];
};

function fill() {
  const lines = linesOf();
  if (!lines.length) return false;
  const first = lines[0], d = data[first.id];
  box.querySelector(".cr-pic").href = d.url;
  box.querySelector(".cr-pic img").src = d.img;
  const price = box.querySelector(".price-now");
  if (price) {
    price.textContent = money(d.usd * first.qty);
    price.classList.toggle("on-sale", d.was != null);
  }
  drawEnds();
  return true;
}

// The sale's real end (SALE.until in src/config/site.ts), as "10 days 4 hours", then "3 hours 12 minutes", by the
// minute while the card is on screen. Gone once the moment has passed.
const lang = document.documentElement.lang;
const unit = (n, u) => new Intl.NumberFormat(lang, { style: "unit", unit: u, unitDisplay: "long" }).format(n);
let ticking = null;
function drawEnds() {
  const ends = box.querySelector(".cr-ends");
  if (!ends) return;
  const left = Date.parse(box.dataset.until) - Date.now();
  if (!(left > 0)) { ends.hidden = true; return; }
  const m = Math.floor(left / 60000), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), min = m % 60;
  const time = d > 0 ? `${unit(d, "day")} ${unit(h, "hour")}` : h > 0 ? `${unit(h, "hour")} ${unit(min, "minute")}` : unit(Math.max(1, min), "minute");
  ends.textContent = box.dataset.ends.replace("{time}", time);
  ends.hidden = false;
  clearTimeout(ticking);
  ticking = setTimeout(() => { if (!box.hidden) drawEnds(); }, 60000);
}

// The picture's column as wide as the card is tall, so the square picture shows whole. Twice: the new width can
// rewrap the words beside it and change the height once more.
function fitPic() {
  for (let i = 0; i < 3; i++) {
    const h = Math.round(box.getBoundingClientRect().height);
    if (box.style.getPropertyValue("--pic") === `${h}px`) break;
    box.style.setProperty("--pic", `${h}px`);
  }
}
addEventListener("resize", () => { if (box && !box.hidden) { box.style.removeProperty("--pic"); fitPic(); } });

const busy = () => menu?.open || !!document.querySelector("dialog[open]");

function show() {
  if (!fill()) return;
  if (!preview) markSeen();
  box.hidden = false;
  fitPic();
  requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add("is-in")));
}

function hide() {
  if (box.hidden) return;
  box.classList.remove("is-in");
  setTimeout(() => { box.hidden = true; }, 300);
}

if (box && preview) {
  cartReady.then(() => setTimeout(show, 600));
} else if (box && !seen()) {
  cartReady.then(() => {
    if (!cartGet().length) return; // only for a cart filled before this page: a new one opens the cart itself
    let tries = 0;
    const attempt = () => {
      if (seen() || !cartGet().length) return;
      if (busy()) { if (++tries < 30) setTimeout(attempt, 2000); return; }
      show();
    };
    setTimeout(attempt, DELAY);
  });

}

if (box) {
  box.querySelector(".cr-x").addEventListener("click", hide);
  box.querySelector(".cr-go").addEventListener("click", () => { hide(); openCart(); });
  document.addEventListener("wizy:cart", () => { if (!box.hidden && !fill()) hide(); });
  document.addEventListener("wizy:currency", () => { if (!box.hidden) fill(); });
  // The cart opened some other way (header bag, menu): the reminder has done its work.
  document.querySelector(".cart-drawer")?.addEventListener("toggle", (e) => { if (e.newState === "open") hide(); });
}
