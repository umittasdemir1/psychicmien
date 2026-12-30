// The checkout page (src/pages/[lang]/checkout/index.astro): the cart (site/cart.js) as the order summary, and Whop's
// embedded payment form for the whole cart: one item per reading, with its quantity, in one payment. The answers go
// with the payment as metadata, line by line, so Mien finds them on the order. An empty cart shows the way back to the
// readings. Every amount here is what is charged, in the currency of the visitor's country, whatever the menu shows. A change to the cart (in its panel, here or in another tab) draws the page again.
import { BLIND } from "./questions.js";
import { el } from "./site/dom.js";
import { flatOff, minCharge, payCurrency, payMoney as money } from "./site/currency.js";
import { data } from "./site/saved.js";
import { call } from "./membership-api.js";
import { cartGet, cartReady } from "./site/cart.js";
import { member } from "./site/member.js";
import { promoLinkCode } from "./site/promo-link.js";
import { visitSource } from "./site/source.js";
import { closePayment, consentVersion, openPayment as openForm } from "./whop-form.js";

// Whop's metadata: at most 40 string pairs, each value at most 512 characters (tried against Whop, 2026-12-19). A
// longer answer is cut into parts: per line at most 9 pairs (reading, name, birth, country, questions in 4, second
// person), so the cart's 4 lines, the language, the member's tag, the accepted texts and the source take exactly 40: nothing more fits.
const PART = 512;
const root = document.getElementById("checkout");
const { promos, products } = JSON.parse(document.getElementById("checkout-promos").textContent);
const fieldNames = JSON.parse(document.getElementById("checkout-answers").dataset.fields);
const promoForm = document.getElementById("checkout-promo-form");
const promoMsg = document.getElementById("checkout-promo-msg");
const promoChip = document.getElementById("checkout-promo-chip");
const promoKind = document.getElementById("checkout-promo-kind");
const discountRow = document.getElementById("checkout-discount");
const totalEl = document.getElementById("checkout-total");

let lines = [];
let promo = null; // the code taken: { code (as written), send (the one Whop gets), entry }
// A member's own discount (api/src/membership.ts): on by itself, unless a code gives more (Whop takes one code a payment).
// Its code is made for this member at the payment, and never shown.
let perk = null; // { code, entry }
const deal = () => promo ?? perk;
const discountName = document.getElementById("checkout-discount-name");
const promoName = discountName.textContent;

const round = (n) => Math.round(n * 100) / 100;
// Two ways to price the cart: at the sale price (the usual plans), or at the full price (fp: the full-price plans),
// paid when a coupon is taken off the full price instead of the sale (entry.full). `full` picks the way.
const unitOf = (l, full) => (full ? (data[l.id].was ?? data[l.id].now) : data[l.id].now);
const lineSumOf = (l, full) => round(unitOf(l, full) * l.qty);
const subtotalOf = (full) => round(lines.reduce((sum, l) => sum + lineSumOf(l, full), 0));
const fullNow = () => !!promo?.entry.full;
const lineSum = (l) => lineSumOf(l, fullNow());
const subtotal = () => subtotalOf(fullNow());

// For /checkout/thanks/ (where Whop sends the buyer after paying): which language this tab bought in.
try {
  sessionStorage.setItem("wizy-last-checkout", JSON.stringify({ lang: root.dataset.lang }));
} catch {}

/** The answers as Whop metadata: per line n, "n_reading" (listing id × quantity) and its
 * answers as "n_name", ...; a long answer in parts ("n_questions_1", "n_questions_2", ...). A member's payment also
 * carries their signed tag, so the order lands in their account (Orders; api/src/webhook.ts). */
function metadata() {
  const meta = { lang: root.dataset.lang };
  if (member.on && member.tag) meta.member = member.tag;
  // the terms, refund and delivery texts the buyer accepted (the payment form opens only after the box is ticked)
  meta.consent = consentVersion();
  const source = visitSource();
  if (source) meta.source = source;
  lines.forEach((l, i) => {
    const n = i + 1;
    meta[`${n}_reading`] = `${l.id} x${l.qty}`;
    for (const [key, value] of Object.entries(l.a ?? {})) {
      if (!value) continue;
      if (value.length <= PART) meta[`${n}_${key}`] = value;
      else for (let p = 0; p * PART < value.length; p++) meta[`${n}_${key}_${p + 1}`] = value.slice(p * PART, (p + 1) * PART);
    }
  });
  return meta;
}

/** Whop's form for the cart as it is now (whop-form.js), opened again with a promo code. */
async function openPayment() {
  const mine = perk;
  if (!promo && mine && !mine.code) {
    closePayment(); // no form at another price meanwhile
    mine.asked ??= call("membership/discount", {});
    try { mine.code = (await mine.asked).code; } catch (e) {
      console.error("member discount:", e);
      if (perk !== mine) return;
      // the total must be what the form charges: without the discount, and said so
      perk = null;
      if (!promo) {
        promoMsg.textContent = promoMsg.dataset.failed;
        promoMsg.hidden = false;
        drawTotals();
      }
    }
    if (perk !== mine && perk) return; // the member changed meanwhile: a newer call opens the form
  }
  if (!lines.length) return;
  return openForm({
    items: lines.map((l) => ({ plan: fullNow() ? data[l.id].fp : data[l.id].plan, quantity: l.qty })),
    promoCode: promo?.send ?? perk?.code,
    metadata: metadata(),
  });
}

/** The member's discount for the cart as it is, or none (no membership running, or too little left to charge). */
function setPerk() {
  const percent = (member.on && member.membership?.discount) || 0;
  const entry = { type: "percent", amount: percent, currency: "usd", product: null };
  if (!percent || round(subtotalOf(false) - discountOf(entry)) < minCharge()) perk = null;
  else if (perk?.entry.amount !== percent) perk = { code: null, entry };
}

/** The readings, as shop checkouts list them: picture with the quantity on it, name, SKU, price for the line. */
function drawItems() {
  document.getElementById("checkout-items").replaceChildren(...lines.map((l) => {
    const d = data[l.id];
    return el("div", { class: "checkout-item" },
      el("span", { class: "checkout-thumb" },
        el("img", { src: d.img, alt: "", width: "300", height: "300" }),
        el("span", { class: "checkout-qty", "aria-hidden": "true" }, String(l.qty))),
      el("span", { class: "checkout-item-text" },
        el("a", { class: "checkout-item-name", href: d.url, lang: "en", dir: "auto" }, d.t),
        el("span", { class: "checkout-item-sku" }, root.dataset.sku.replace("{id}", String(l.id)))),
      el("span", { class: "checkout-item-price" },
        // with a coupon off the full price the line is at the full price (the coupon is the discount)
        d.was != null && !fullNow() ? el("s", { class: "price-was" }, money(round(d.was * l.qty))) : null,
        el("span", { class: "price-now" }, money(lineSum(l)))));
  }));
}

/** The answers, under each reading's name. */
function drawAnswers() {
  document.getElementById("checkout-answers").replaceChildren(...lines.map((l) =>
    el("div", { class: "checkout-answers-line" },
      lines.length > 1 ? el("h3", { lang: "en", dir: "auto" }, data[l.id].t) : null,
      el("dl", {}, ...Object.entries(fieldNames).filter(([k]) => l.a?.[k] && !(k === "questions" && l.a[k] === BLIND)).map(([k, label]) =>
        el("div", {}, el("dt", {}, (k === "questions" && data[l.id].q?.l) || label), el("dd", { dir: "auto" }, l.a[k])))))));
}

/** The discount a promo code gives this cart: on every line, or only on its own reading's lines. */
function discountOf(entry) {
  const base = round(lines.filter((l) => entry.product === null || products[l.id] === entry.product).reduce((s, l) => s + lineSumOf(l, !!entry.full), 0));
  if (entry.type === "percent") return round((base * entry.amount) / 100);
  return Math.min(base, flatOff(entry, true));
}

function drawTotals() {
  const sub = subtotal();
  const discount = deal() ? discountOf(deal().entry) : 0;
  document.getElementById("checkout-subtotal").textContent = money(sub);
  discountRow.hidden = !deal();
  discountName.textContent = promo ? promoName : discountName.dataset.member;
  promoChip.hidden = promoKind.hidden = !promo;
  discountRow.querySelector("[data-discount]").textContent = discount > 0 ? `−${money(discount)}` : "";
  totalEl.textContent = money(Math.max(0, round(sub - discount)));
}

function removePromo(reopen = true) {
  promo = null;
  promoForm.hidden = false;
  promoForm.reset();
  if (lines.length) drawItems();
  drawTotals();
  if (reopen) openPayment();
}

// The summary stays a skeleton (one row per reading in the cart) until it is drawn and its pictures are decoded,
// then appears whole.
const sumInner = document.getElementById("checkout-sum-inner");
{
  const n = Math.max(1, cartGet().length);
  const skel = sumInner.querySelector(".sum-skel");
  sumInner.style.setProperty("--n", String(n));
  sumInner.style.setProperty("--c", `${sumInner.querySelector(".checkout-consent").offsetHeight}px`);
  const bar = (style) => el("i", { class: "sk-t", style });
  skel.querySelector(".sk-items").replaceChildren(...Array.from({ length: n }, () => el("i", {},
    el("i", { class: "sk-pic" }),
    bar("--y:6px;--w:45%;--h:16px;inset-inline-start:80px"),
    bar("--y:36px;--w:28%;--h:11px;inset-inline-start:80px"),
    el("i", { class: "sk-t sk-end", style: "--y:6px;--w:42px;--h:12px" }),
    el("i", { class: "sk-t sk-end", style: "--y:31px;--w:40px;--h:13px" }))));
}
function showSummary() {
  if (!sumInner.classList.contains("is-loading")) return;
  const pics = [...sumInner.querySelectorAll(".checkout-items img")].map((img) => img.decode().catch(() => {}));
  Promise.race([Promise.all(pics), new Promise((r) => setTimeout(r, 4000))]).then(() => sumInner.classList.remove("is-loading"));
}

let drawn = null;
function draw() {
  // the same cart again (an answer of the account that changed nothing): Whop's form stays as it is
  const now = JSON.stringify([cartGet(), (member.on && member.membership?.discount) || 0, member.on && member.orders.length > 0]);
  if (now === drawn) return;
  drawn = now;
  lines = cartGet().filter((l) => data[l.id]?.plan);
  const empty = lines.length === 0;
  root.hidden = empty;
  document.getElementById("checkout-empty").hidden = !empty;
  document.querySelector(".checkout-sum-col").hidden = empty;
  if (empty) {
    closePayment();
    return;
  }
  setPerk();
  // A code limited to a reading that left the cart no longer counts.
  if (promo && !lines.some((l) => promo.entry.product === null || products[l.id] === promo.entry.product)) removePromo(false);
  // nor one that no longer suits the cart as it is now (too low, or no longer better than the sale)
  if (promo && whyNot(promo.entry)) removePromo(false);
  drawItems();
  drawAnswers();
  drawTotals();
  showSummary();
  openPayment();
}

// "Remind me", for a visitor without an account (api/src/remind.ts); the thank-you page takes it back once they have paid.
const remind = document.getElementById("checkout-remind");
const showRemind = () => { remind.hidden = member.on; };
const remindForm = remind.querySelector("form"), remindMsg = remind.querySelector(".checkout-remind-msg");
remindForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const say = (k) => { remindMsg.textContent = remindMsg.dataset[k]; };
  if (!remindForm.email.value.trim() || !remindForm.email.checkValidity()) { say("bad"); remindForm.email.focus(); return; }
  const button = remindForm.querySelector("button");
  button.disabled = true;
  try {
    const r = await fetch(`${remindForm.dataset.api}/cart/remind`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: remindForm.email.value, website: remindForm.website.value, lang: remindForm.dataset.lang, lines: lines.map((l) => ({ id: l.id, qty: l.qty })) }),
    });
    const a = await r.json().catch(() => null);
    if (r.ok) {
      try { if (a?.token) localStorage.setItem("wz-remind", a.token); } catch {}
      remindForm.hidden = true;
    }
    say(r.ok ? "done" : { BAD_EMAIL: "bad", ALREADY_SENT: "sent" }[a?.error?.code] ?? "error");
  } catch { say("error"); }
  button.disabled = false;
});
document.addEventListener("wizy:member", showRemind);
showRemind();

async function sha256(text) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// The discount code field (as shop checkouts). The page knows the active codes only by their SHA-256 hash
// (scripts/sync-whop.ts), and a signed-in member's own coupons from the account (site/member.js), so a code given in
// the panel a moment ago works at once. A code the buyer types (or brought in a ?code= link, site/promo-link.js) is
// looked up, the discount and the new total are shown, and Whop's form opens again with the code, which Whop itself
// checks and applies at payment.
const fitsCart = (entry) => entry.product === null || lines.some((l) => products[l.id] === entry.product);
const live = (entry) => !entry.expires || Date.parse(entry.expires) > Date.now();

/** A signed-in member's unused coupon with this code, in the shape of a promos.json entry. */
function memberEntry(code) {
  const c = member.on ? member.coupons.find((x) => !x.used && x.code.toLowerCase() === code.toLowerCase()) : null;
  if (!c) return null;
  return {
    type: c.type, amount: c.amount, currency: (c.currency ?? "usd").toLowerCase(), amounts: c.amounts,
    product: c.product ? (products[c.product] ?? "none") : null,
    expires: c.expires ? new Date(c.expires * 1000).toISOString() : null, newOnly: false,
    ...(c.stack === false ? { full: true } : {}),
  };
}

/** A flat code belongs to one currency at Whop: WELCOME5 (dollars) has WELCOME5TRY, WELCOME5EUR, ... beside it. The buyer
 * writes the first; Whop gets the one of the currency paid here. */
const ownCode = (entry, code) => (entry.type === "flat" && entry.currency.toUpperCase() !== payCurrency() ? code + payCurrency() : code);

async function findEntry(code) {
  const own = memberEntry(code);
  if (own) return live(own) && fitsCart(own) ? { ...own, send: ownCode(own, code) } : null;
  const known = async (text) => { const hash = await sha256(text.toLowerCase()); return promos.find((p) => p.hash === hash && live(p) && fitsCart(p)) ?? null; };
  const entry = await known(code);
  if (!entry || ownCode(entry, code) === code) return entry;
  const other = await known(ownCode(entry, code));
  return other && { ...other, send: ownCode(entry, code) };
}

/**
 * Why a code cannot be taken for this cart, or null. The total with it is the sale price less the code, or (a code off
 * the full price) the full price less the code. "low": under what Whop can charge, so the form could not be paid;
 * "better": a code off the full price that does not beat the sale price the buyer already has; "invalid": a code off
 * the full price for a reading without a full-price plan yet; "first": a first-order code for a member who has ordered
 * (Whop knows a guest only by the email they pay with, and refuses there: the line under the code says so); "member": it gives no more than the member's own discount.
 */
function whyNot(entry) {
  if (entry.type === "flat" && !flatOff(entry, true)) return "invalid"; // not for this currency
  if (entry.newOnly && member.on && member.orders.length) return "first";
  if (entry.full && lines.some((l) => !data[l.id].fp)) return "invalid";
  const total = round(subtotalOf(!!entry.full) - discountOf(entry));
  if (total < minCharge()) return "low";
  if (perk && total >= round(subtotalOf(false) - discountOf(perk.entry))) return "member";
  return entry.full && total >= subtotalOf(false) ? "better" : null;
}

/** Takes a code: true when it gives this cart a discount. `quiet`: a code from a link that does not fit says nothing. */
async function applyCode(code, quiet = false) {
  const input = promoForm.elements.namedItem("code");
  const entry = code ? await findEntry(code) : null;
  const why = entry ? whyNot(entry) : "invalid";
  if (why) {
    if (!quiet || why !== "invalid") {
      promoMsg.textContent = promoMsg.dataset[why];
      promoMsg.hidden = false;
      input.setAttribute("aria-invalid", "true");
    }
    return false;
  }
  promoMsg.hidden = true;
  input.removeAttribute("aria-invalid");
  promo = { code, send: entry.send ?? code, entry };
  promoChip.querySelector("[data-code]").textContent = code.toUpperCase();
  promoKind.textContent = entry.newOnly ? promoKind.dataset.first : entry.full ? promoKind.dataset.full : promoKind.dataset.top;
  promoForm.hidden = true;
  drawItems();
  drawTotals();
  openPayment();
  return true;
}

promoForm.addEventListener("submit", (e) => {
  e.preventDefault();
  applyCode(promoForm.elements.namedItem("code").value.trim());
});
promoChip.querySelector("button").addEventListener("click", () => removePromo());

document.addEventListener("wizy:cart", () => cartReady.then(draw));
document.addEventListener("wizy:member", () => cartReady.then(draw)); // the member's discount came or went
cartReady.then(draw, draw);
// A code brought in a link (?code=…, kept by site/promo-link.js) is tried once the cart is drawn; a member's own
// coupons arrive with the account, so it is tried again then.
const linkCode = promoLinkCode();
if (linkCode) {
  const tryLink = () => { if (!promo && lines.length) applyCode(linkCode, true); };
  cartReady.then(tryLink, () => {});
  document.addEventListener("wizy:member", tryLink);
}
