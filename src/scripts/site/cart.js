// The cart (src/components/site/CartDrawer.astro and the bag in the header): readings to pay for on the site, kept in
// this browser. Each line is a reading, its quantity and the answers it was added with; the same reading added again
// with the same answers adds to its line. Names, pictures, prices and Whop plans come from /data/saved-{lang}.json
// (saved.js): a reading that can no longer be bought on the site (no plan) drops out of the cart.
// At most MAX_LINES lines: the whole order travels to Whop as one payment, whose metadata holds up to 40 pairs, and each
// line's answers take up to 8 of them (src/scripts/checkout.js).
import { el } from "./dom.js";
import { money } from "./currency.js";
import { data, ready, isLoaded } from "./saved.js";

const KEY = "wizy.cart";
export const MAX_LINES = 4;

const drawer = document.querySelector(".cart-drawer");

/** The lines: { k, id, qty, a } (k a key of the line, a the answers). Until the readings have arrived every kept line
 * counts; after that only those still sold on the site. */
export function cartGet() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v.filter((l) => l && l.id && (!isLoaded() || data[l.id]?.plan)) : [];
  } catch {
    return [];
  }
}

function cartSet(lines) {
  try {
    localStorage.setItem(KEY, JSON.stringify(lines));
  } catch {}
  draw();
  document.dispatchEvent(new Event("wizy:cart"));
}

export const cartClear = () => cartSet([]);

const sameAnswers = (a, b) => JSON.stringify(a ?? {}) === JSON.stringify(b ?? {});
const maxOf = (id) => data[id]?.max || 1;

/** Adds `qty` of reading `id` with its answers. False when the cart already holds MAX_LINES other lines. */
export const cartAdd = (id, qty, answers) =>
  ready.then(() => {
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

/** The number of readings in the cart, on the header's red dot. */
function drawCount() {
  const n = cartGet().reduce((sum, l) => sum + l.qty, 0);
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
      el("div", { class: "cart-side" },
        remove,
        el("span", { class: "cart-price" },
          d.was != null ? el("s", { class: "price-was" }, money(d.was * l.qty)) : null,
          el("span", { class: "price-now" }, money(d.usd * l.qty)))));
  }));
  drawer.querySelector("[data-cart-sub]").textContent = money(lines.reduce((sum, l) => sum + (data[l.id]?.usd ?? 0) * l.qty, 0));
}

function draw() {
  drawCount();
  if (drawer?.open) drawLines();
}

/** Opens the cart; `full`: say the cart has no room for another reading. */
export const openCart = (full = false) =>
  ready.then(() => {
    if (!drawer) return;
    const note = drawer.querySelector(".cart-note");
    note.textContent = note.dataset.full.replace("{n}", String(MAX_LINES));
    note.hidden = !full;
    drawLines();
    if (!drawer.open) drawer.showModal();
    drawer.focus({ focusVisible: false });
  });

if (drawer) {
  document.querySelectorAll("[data-cart-open]").forEach((b) => b.addEventListener("click", () => openCart()));
  drawer.querySelector(".cart-x").addEventListener("click", () => drawer.close());
  // A click on the dimmed page beside the panel closes it.
  drawer.addEventListener("click", (e) => {
    const r = drawer.getBoundingClientRect();
    if (e.target === drawer && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) drawer.close();
  });
  document.addEventListener("wizy:currency", draw);
  addEventListener("storage", (e) => {
    if (e.key === KEY) draw();
  });
  drawCount();
  ready.then(drawCount);
}
