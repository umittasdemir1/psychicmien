// The cart (src/components/site/CartDrawer.astro, the bag in the header and the menu's Cart row): readings to pay for
// on the site, kept in this browser for a guest and only in the account for a member (member.js; a guest's cart moves
// into the account at sign-in). Each line is a reading, its quantity and the answers it was added with; the same reading added again
// with the same answers adds to its line. Names, pictures, prices and Whop plans come from /data/saved-{lang}.json
// (saved.js): a reading that can no longer be bought on the site (no plan) drops out of the cart.
// At most MAX_LINES lines: the whole order travels to Whop as one payment, whose metadata holds up to 40 pairs, and each
// line's answers take up to 9 of them (src/scripts/checkout.js).
import { questionBoxes } from "../question-boxes.js";
import { BLIND, questionsFor, roomFor, splitQuestions } from "../questions.js";
import { closeMenuUnder, el } from "./dom.js";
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
  const lines = member.on ? member.cart : localGet();
  if (!isLoaded()) return lines;
  // (a cart kept from when an order could hold more of one reading comes down to what it may hold now)
  return lines.filter((l) => data[l.id]?.plan).map((l) => (l.qty > maxOf(l.id) ? { ...l, qty: maxOf(l.id) } : l));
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
let still = false; // while the questions are saved from the cart itself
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

/** Lines whose questions stand open in the cart, by key: kept open when the list is drawn again. */
const asking = new Set();
const setQty = (k, qty) => { keepWritten(); cartSet(cartGet().map((l) => (l.k === k ? { ...l, qty: Math.min(maxOf(l.id), Math.max(1, qty)) } : l))); };
/** The questions as written in the cart (an emptied box keeps the old ones). The list is not drawn again: the visitor may
 * be on their way to another button of it. */
function setQuestions(k, text) {
  const lines = cartGet();
  const l = lines.find((x) => x.k === k);
  // emptied where it may be: an open reading
  text = text.trim() || (data[l?.id]?.q?.m === "opt" ? BLIND : "");
  if (!l || !text || l.a?.questions === text) return;
  still = true;
  cartSet(lines.map((x) => (x.k === k ? { ...x, a: { ...x.a, questions: text } } : x)));
  still = false;
}
const removeLine = (k) => cartSet(cartGet().filter((l) => l.k !== k));

/** How many questions a line has more than its quantity covers (after the quantity went down). */
const extra = (l) => (["text", "off"].includes(data[l.id]?.q?.m) ? 0 : Math.max(0, splitQuestions(l.a?.questions).length - questionsFor(l.qty)));
/** What is written in the open question boxes, by line: read when the cart closes. */
const written = new Map();
const keepWritten = () => written.forEach((text, k) => setQuestions(k, text()));

/** Under a line of more than one: the questions, to add those the quantity gives, asked as in the reading's form
 * (numbered boxes, or one box; data's `q`, src/lib/saved-data.ts). */
function askBox(l) {
  const w = drawer.dataset;
  const q = data[l.id].q ?? {};
  const one = q.m === "text";
  const title = one ? q.l ?? w.ask : `${q.l ?? w.ask} ${w.upTo.replace("{n}", String(questionsFor(l.qty)))}`;
  let body;
  if (one) {
    body = el("textarea", { rows: "4", maxlength: String(roomFor(l.qty)), dir: "auto", "aria-label": title });
    body.value = l.a?.questions ?? "";
    written.set(l.k, () => body.value);
  } else {
    body = el("div", { class: "cart-questions", role: "group", "aria-label": title });
    const boxes = questionBoxes(body, {
      qty: l.qty,
      text: l.a?.questions === BLIND ? "" : l.a?.questions,
      words: { item: q.item ?? w.item, add: q.add ?? w.add, left: w.left, over: w.over, remove: w.removeItem },
      icons: { plus: () => icon(1), cross: () => icon(2) },
    });
    written.set(l.k, boxes.value);
  }
  body.addEventListener("change", () => setQuestions(l.k, written.get(l.k)()));
  const box = el("details", { class: "cart-ask" }, el("summary", {}, el("span", {}, title), icon(1), icon(0)), body);
  box.open = asking.has(l.k);
  box.addEventListener("toggle", () => (box.open ? asking.add(l.k) : asking.delete(l.k)));
  return box;
}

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

/** Opens a line's questions, softly, once the list is drawn. */
function openAsk(k) {
  const box = [...drawer.querySelectorAll(".cart-row")].find((r) => r.dataset.k === k)?.querySelector(".cart-ask");
  if (box) requestAnimationFrame(() => requestAnimationFrame(() => (box.open = true)));
  return box;
}

function drawLines() {
  if (!drawer) return;
  const lines = cartGet();
  const list = drawer.querySelector(".cart-list");
  drawer.querySelector(".cart-empty").hidden = lines.length > 0;
  drawer.querySelector(".cart-foot").hidden = lines.length === 0;
  written.clear();
  list.replaceChildren(...lines.map((l) => {
    const d = data[l.id];
    if (!d) return "";
    const down = el("button", { type: "button", "aria-label": drawer.dataset.down, title: drawer.dataset.down }, icon(0));
    const up = el("button", { type: "button", "aria-label": drawer.dataset.up, title: drawer.dataset.up }, icon(1));
    down.disabled = l.qty <= 1;
    up.disabled = l.qty >= maxOf(l.id);
    down.addEventListener("click", () => {
      setQty(l.k, l.qty - 1);
      if (cartGet().some((x) => x.k === l.k && extra(x))) openAsk(l.k);
    });
    // one more is three more questions: their boxes open at once
    up.addEventListener("click", () => {
      setQty(l.k, l.qty + 1);
      openAsk(l.k);
    });
    const remove = el("button", { type: "button", class: "cart-remove", "aria-label": drawer.dataset.remove, title: drawer.dataset.remove }, icon(2));
    remove.addEventListener("click", () => removeLine(l.k));
    return el("li", { class: "cart-row", "data-k": l.k },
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
        remove),
      (l.qty > 1 && d.q?.m !== "off") || extra(l) ? askBox(l) : null);
  }));
  const sum = lines.reduce((s, l) => s + (data[l.id]?.usd ?? 0) * l.qty, 0);
  drawer.querySelector("[data-cart-sub]").textContent = money(sum);
  // a member's discount comes off at checkout by itself (checkout.js)
  const off = (member.on && member.membership?.discount) || 0;
  const row = drawer.querySelector("[data-cart-member]");
  row.hidden = !off;
  row.lastElementChild.textContent = `−${money(Math.round(sum * off) / 100)}`;
}

function draw() {
  drawCount();
  if (drawer?.open && !still) drawLines();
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
    closeMenuUnder(b);
    openCart();
  }));
  // more questions than the quantity covers: the extra ones go first
  drawer.querySelector(".cart-go").addEventListener("click", (e) => {
    keepWritten();
    const l = cartGet().find(extra);
    if (!l) return;
    e.preventDefault();
    openAsk(l.k)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });
  drawer.querySelector(".drawer-x").addEventListener("click", () => drawer.close());
  drawer.addEventListener("close", () => {
    keepWritten();
    asking.clear();
  });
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
