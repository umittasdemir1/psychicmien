// The cart (src/components/site/CartDrawer.astro, the bag in the header and the menu's Cart row): readings to pay for
// on the site, kept in this browser for a guest and only in the account for a member (member.js; a guest's cart moves
// into the account at sign-in). Each line is a reading, its quantity and the answers it was added with; the same reading added again
// with the same answers adds to its line. Names, pictures, prices and Whop plans come from /data/saved-{lang}.json
// (saved.js): a reading that can no longer be bought on the site (no plan) drops out of the cart.
// At most MAX_LINES lines: the whole order travels to Whop as one payment, whose metadata holds up to 40 pairs, and each
// line's answers take up to 8 of them (src/scripts/checkout.js).
import { el, menu } from "./dom.js";
import { money } from "./currency.js";
import { member, memberReady, send, touch } from "./member.js";
import { data, ready, isLoaded } from "./saved.js";

const KEY = "wizy.cart";
export const MAX_LINES = 4;

const drawer = document.querySelector(".cart-drawer");

/** The lines: { k, id, qty, a } (k a key of the line, a the answers). Until the readings have arrived every kept line
 * counts; after that only those still sold on the site. */
function localGet() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v.filter((l) => l && l.id) : [];
  } catch {
    return [];
  }
}

export function cartGet() {
  return (member.on ? member.cart : localGet()).filter((l) => !isLoaded() || data[l.id]?.plan);
}

/** A guest's cart, to move into the account at sign-in; then it leaves this browser. */
export const guestCart = localGet;
export const forgetGuestCart = () => {
  try { localStorage.removeItem(KEY); } catch {}
};

/** Settled once the readings and (for a member) the account's cart are here. */
export const cartReady = Promise.all([ready, memberReady]);

// "wizy:cart" tells the page (checkout) the cart changed: only when it really did, not at every answer of the account.
let shownCart = "";
function changed() {
  draw();
  const now = JSON.stringify(cartGet());
  if (now === shownCart) return;
  shownCart = now;
  document.dispatchEvent(new Event("wizy:cart"));
}

// A member's cart goes to the account a moment after the last change (quick taps on +/− make one request), and at
// once when the page closes.
let saving = null;
const saveCart = () => {
  clearTimeout(saving);
  saving = null;
  send("cart", { lines: member.cart }, "PUT");
};
addEventListener("pagehide", () => { if (saving) saveCart(); });

function cartSet(lines) {
  if (member.on) {
    member.cart = lines;
    touch();
    clearTimeout(saving);
    saving = setTimeout(saveCart, 400);
  } else {
    try {
      localStorage.setItem(KEY, JSON.stringify(lines));
    } catch {}
  }
  changed();
}

export const cartClear = () => memberReady.then(() => cartSet([]));

const sameAnswers = (a, b) => JSON.stringify(a ?? {}) === JSON.stringify(b ?? {});
const maxOf = (id) => data[id]?.max || 1;

/** Adds `qty` of reading `id` with its answers. False when the cart already holds MAX_LINES other lines. */
export const cartAdd = (id, qty, answers) =>
  cartReady.then(() => {
    if (!data[id]?.plan) return false;
    const lines = cartGet();
    const hit = lines.find((l) => l.id === id && sameAnswers(l.a, answers));
    if (hit) hit.qty = Math.min(maxOf(id), hit.qty + qty);
    else if (lines.length >= MAX_LINES) return false;
    else lines.push({ k: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, id, qty: Math.min(maxOf(id), qty), a: answers });
    cartSet(lines);
    return true;
  });

const setQty = (k, qty) => cartSet(cartGet().map((l) => (l.k === k ? { ...l, qty: Math.min(maxOf(l.id), Math.max(1, qty)) } : l)));
const removeLine = (k) => cartSet(cartGet().filter((l) => l.k !== k));

/** The number of readings in the cart, on the header's red dot and the menu's Cart row (with their pictures). */
function drawCount() {
  const lines = cartGet();
  const n = lines.reduce((sum, l) => sum + l.qty, 0);
  document.querySelectorAll("[data-cart-row]").forEach((row) => {
    row.querySelector(".sv-pics").replaceChildren(...lines.filter((l) => data[l.id]).slice(0, 3)
      .map((l) => el("span", { class: "sv-pic" }, el("img", { src: data[l.id].img, alt: "", width: "18", height: "18" }))));
    const count = row.querySelector(".sv-count");
    count.textContent = String(n);
    count.classList.toggle("none", !n);
    row.setAttribute("aria-label", `${row.dataset.label}: ${n}`);
  });
  document.querySelectorAll("[data-cart-count]").forEach((c) => {
    c.textContent = n > 9 ? "9+" : String(n);
    c.hidden = n === 0;
    const btn = c.closest("[data-cart-open]");
    btn?.setAttribute("aria-label", n ? `${btn.dataset.label}: ${n}` : btn.dataset.label);
  });
}

const icon = (i) => drawer.querySelector("#cart-icons").content.children[i].cloneNode(true);

function drawLines() {
  if (!drawer) return;
  const lines = cartGet();
  const list = drawer.querySelector(".cart-list");
  drawer.querySelector(".cart-empty").hidden = lines.length > 0;
  drawer.querySelector(".cart-foot").hidden = lines.length === 0;
  list.replaceChildren(...lines.map((l) => {
    const d = data[l.id];
    if (!d) return "";
    const down = el("button", { type: "button", "aria-label": drawer.dataset.down, title: drawer.dataset.down }, icon(0));
    const up = el("button", { type: "button", "aria-label": drawer.dataset.up, title: drawer.dataset.up }, icon(1));
    down.disabled = l.qty <= 1;
    up.disabled = l.qty >= maxOf(l.id);
    down.addEventListener("click", () => setQty(l.k, l.qty - 1));
    up.addEventListener("click", () => setQty(l.k, l.qty + 1));
    const remove = el("button", { type: "button", class: "cart-remove", "aria-label": drawer.dataset.remove, title: drawer.dataset.remove }, icon(2));
    remove.addEventListener("click", () => removeLine(l.k));
    return el("li", { class: "cart-row" },
      el("a", { class: "cart-pic", href: d.url, tabindex: "-1" }, el("img", { src: d.img, alt: "", width: "64", height: "64", loading: "lazy" })),
      el("div", { class: "cart-main" },
        el("a", { class: "cart-name", href: d.url, lang: "en", dir: "auto" }, d.t),
        l.a?.name ? el("span", { class: "cart-for", dir: "auto" }, drawer.dataset.for.replace("{name}", l.a.name)) : null,
        el("div", { class: "cart-qty" }, down, el("span", { "aria-live": "polite" }, String(l.qty)), up)),
      // the price beside the name, the remove button beside the quantity: with one price (no sale) no hole is left
      el("div", { class: "cart-side" },
        el("span", { class: "cart-price" },
          d.was != null ? el("s", { class: "price-was" }, money(d.was * l.qty)) : null,
          el("span", { class: "price-now" }, money(d.usd * l.qty))),
        remove));
  }));
  drawer.querySelector("[data-cart-sub]").textContent = money(lines.reduce((sum, l) => sum + (data[l.id]?.usd ?? 0) * l.qty, 0));
}

function draw() {
  drawCount();
  if (drawer?.open) drawLines();
}

/** Opens the cart; `full`: say the cart has no room for another reading. */
export const openCart = (full = false) =>
  cartReady.then(() => {
    if (!drawer) return;
    const note = drawer.querySelector(".cart-note");
    note.textContent = note.dataset.full.replace("{n}", String(MAX_LINES));
    note.hidden = !full;
    drawLines();
    if (!drawer.open) drawer.showModal();
    drawer.focus({ focusVisible: false });
  });

if (drawer) {
  document.querySelectorAll("[data-cart-open]").forEach((b) => b.addEventListener("click", () => {
    // from the menu: the menu closes, the cart opens in its place
    if (menu?.contains(b)) menu.open = false;
    openCart();
  }));
  drawer.querySelector(".drawer-x").addEventListener("click", () => drawer.close());
  // A click on the dimmed page beside the panel closes it.
  drawer.addEventListener("click", (e) => {
    const r = drawer.getBoundingClientRect();
    if (e.target === drawer && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) drawer.close();
  });
  document.addEventListener("wizy:currency", draw);
  addEventListener("storage", (e) => {
    if (e.key === KEY && !member.on) changed();
  });
  document.addEventListener("wizy:member", changed);
  drawCount();
  ready.then(drawCount);
  cartReady.then(() => { shownCart = JSON.stringify(cartGet()); });
}
