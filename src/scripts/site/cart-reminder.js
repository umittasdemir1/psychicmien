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
  const name = box.querySelector(".cr-name");
  name.href = d.url;
  name.textContent = d.t;
  box.querySelector(".price-now").textContent = money(d.usd * first.qty);
  const was = box.querySelector(".price-was");
  was.textContent = d.was != null ? money(d.was * first.qty) : "";
  was.hidden = d.was == null;
  const more = lines.length - 1;
  const moreEl = box.querySelector(".cr-more");
  moreEl.textContent = more > 0 ? box.dataset.more.replace("{n}", String(more)) : "";
  moreEl.hidden = more <= 0;
  return true;
}

const busy = () => menu?.open || !!document.querySelector("dialog[open]");

function show() {
  if (!fill()) return;
  if (!preview) markSeen();
  box.hidden = false;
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
