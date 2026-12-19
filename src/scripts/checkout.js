// The checkout page (src/pages/[lang]/checkout/index.astro): the cart (site/cart.js) as the order summary, and Whop's
// embedded payment form for the whole cart: one item per reading, with its quantity, in one payment. The answers go
// with the payment as metadata, line by line, so Mien finds them on the order. An empty cart shows the way back to the
// readings. A change to the cart (in its panel, here or in another tab) draws the page again.
import { el } from "./site/dom.js";
import { money } from "./site/currency.js";
import { data, ready } from "./site/saved.js";
import { cartGet } from "./site/cart.js";

const WHOP_SCRIPT = "https://cdn.whop.com/elements/amber/elements.js";
// Whop's metadata: at most 40 string pairs, each value at most 512 characters (tried against Whop, 2026-12-19). A
// longer answer is cut into parts: per line at most 8 pairs (reading, name, birth, country, questions in 2, second
// person in 2), so the cart's 4 lines and the language take at most 33.
const PART = 512;
// Whop's form starts with its own header (seller logo and name, "Details", the readings and prices) and offers a
// "buying for a company" box: our page already shows the order, so those parts are hidden (appearance.classes).
// The form's own top spacing goes too, so its first field lines up with the order summary beside it.
const HIDE = {
  ...Object.fromEntries(
    ["whop-CheckoutSeller", "whop-CheckoutSummary", "whop-CheckoutDetailsToggle", "whop-CheckoutCompanyPurchase"].map((c) => [c, { display: "none" }]),
  ),
  "whop-Checkout": { paddingTop: "0", marginTop: "0" },
  "whop-CheckoutLayout": { paddingTop: "0", marginTop: "0", gap: "0" },
  "whop-CheckoutCollection": { paddingTop: "0", marginTop: "0" },
  "whop-CheckoutDetails": { paddingTop: "0", marginTop: "0" },
};

const root = document.getElementById("checkout");
const errorBox = document.getElementById("checkout-error");
const { promos, products } = JSON.parse(document.getElementById("checkout-promos").textContent);
const fieldNames = JSON.parse(document.getElementById("checkout-answers").dataset.fields);
const promoForm = document.getElementById("checkout-promo-form");
const promoMsg = document.getElementById("checkout-promo-msg");
const promoChip = document.getElementById("checkout-promo-chip");
const discountRow = document.getElementById("checkout-discount");
const totalEl = document.getElementById("checkout-total");

let lines = [];
let promo = null; // the code taken: { code, entry }
let handle = null;

const round = (n) => Math.round(n * 100) / 100;
const lineSum = (l) => round(data[l.id].usd * l.qty);
const subtotal = () => round(lines.reduce((sum, l) => sum + lineSum(l), 0));

// For /checkout/thanks/ (where Whop sends the buyer after paying): which language this tab bought in.
try {
  sessionStorage.setItem("wizy-last-checkout", JSON.stringify({ lang: root.dataset.lang }));
} catch {}

function loadWhop() {
  if (window.WhopElements) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = WHOP_SCRIPT;
    s.async = true;
    s.setAttribute("data-whop-elements", "");
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Whop script did not load"));
    document.head.append(s);
  });
}

/** The answers as Whop metadata: per line n, "n_reading" (listing id × quantity) and its
 * answers as "n_name", ...; a long answer in parts ("n_questions_1", "n_questions_2", ...). */
function metadata() {
  const meta = { lang: root.dataset.lang };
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

// Whop's reason goes to the console, and in `npm run dev` beside the message too; the buyer sees the plain message.
const showError = (err) => {
  if (err) console.error("Whop checkout:", err);
  if (err && import.meta.env.DEV) errorBox.dataset.reason = err.message ?? String(err);
  errorBox.hidden = false;
};

/** Opens Whop's form for the cart, or opens it again with a promo code (Whop fixes the code when the form is made). */
async function openPayment() {
  try {
    handle?.destroy();
  } catch {}
  handle = null;
  errorBox.hidden = true;
  document.getElementById("whop-checkout").replaceChildren();
  try {
    await loadWhop();
    const dark = document.documentElement.dataset.theme === "dark";
    const returnUrl = new URL(root.dataset.thanks, location.origin);
    handle = window.WhopElements({ locale: root.dataset.locale }).checkout.create({
      items: lines.map((l) => ({ plan: data[l.id].plan, quantity: l.qty })),
      ...(promo ? { promoCode: promo.code } : {}),
      metadata: metadata(),
      returnUrl: returnUrl.href,
      locale: root.dataset.locale,
      appearance: { theme: { appearance: dark ? "dark" : "light", accentColor: "red" }, classes: HIDE },
      onError: showError,
      // Paid: straight on to our thank-you page. Whop's own next screen ("check your e-mail to claim your access") is
      // for its memberships; our buyer gets the reading by e-mail from us and needs no Whop account.
      onComplete: (done) => {
        if (done?.result !== "payment") return;
        const to = new URL(returnUrl);
        to.searchParams.set("status", "succeeded");
        if (done.paymentId) to.searchParams.set("payment", done.paymentId);
        location.assign(to.href);
      },
    });
    handle.create("checkout").mount("#whop-checkout");
  } catch (err) {
    showError(err);
  }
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
        d.was != null ? el("s", { class: "price-was" }, money(round(d.was * l.qty))) : null,
        el("span", { class: "price-now" }, money(lineSum(l)))));
  }));
}

/** The answers, under each reading's name. */
function drawAnswers() {
  document.getElementById("checkout-answers").replaceChildren(...lines.map((l) =>
    el("div", { class: "checkout-answers-line" },
      lines.length > 1 ? el("h3", { lang: "en", dir: "auto" }, data[l.id].t) : null,
      el("dl", {}, ...Object.entries(fieldNames).filter(([k]) => l.a?.[k]).map(([k, label]) =>
        el("div", {}, el("dt", {}, label), el("dd", { dir: "auto" }, l.a[k])))))));
}

/** The discount a promo code gives this cart: on every line, or only on its own reading's lines. A flat discount in
 * another currency than dollars: Whop applies it, the page cannot show its size. */
function discountOf(entry) {
  const base = round(lines.filter((l) => entry.product === null || products[l.id] === entry.product).reduce((s, l) => s + lineSum(l), 0));
  if (entry.type === "percent") return round((base * entry.amount) / 100);
  return entry.currency === "usd" ? Math.min(base, entry.amount) : 0;
}

function drawTotals() {
  const sub = subtotal();
  const discount = promo ? discountOf(promo.entry) : 0;
  document.getElementById("checkout-subtotal").textContent = money(sub);
  discountRow.hidden = !promo;
  discountRow.querySelector("[data-discount]").textContent = discount > 0 ? `−${money(discount)}` : "";
  totalEl.textContent = money(Math.max(0, round(sub - discount)));
}

function removePromo(reopen = true) {
  promo = null;
  promoForm.hidden = false;
  promoForm.reset();
  drawTotals();
  if (reopen) openPayment();
}

function draw() {
  lines = cartGet().filter((l) => data[l.id]?.plan);
  const empty = lines.length === 0;
  root.hidden = empty;
  document.getElementById("checkout-empty").hidden = !empty;
  document.querySelector(".checkout-sum-col").hidden = empty;
  if (empty) {
    try {
      handle?.destroy();
    } catch {}
    return;
  }
  // A code limited to a reading that left the cart no longer counts.
  if (promo && !lines.some((l) => promo.entry.product === null || products[l.id] === promo.entry.product)) removePromo(false);
  drawItems();
  drawAnswers();
  drawTotals();
  openPayment();
}

async function sha256(text) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// The discount code field (as shop checkouts). The page knows the active codes only by their SHA-256 hash
// (scripts/sync-whop.ts): a code the buyer types is hashed and looked up, the discount and the new total are shown,
// and Whop's form opens again with the code, which Whop itself checks and applies at payment.
promoForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = promoForm.elements.namedItem("code");
  const code = input.value.trim();
  if (!code) return;
  const hash = await sha256(code.toLowerCase());
  const entry = promos.find((p) => p.hash === hash && (!p.expires || Date.parse(p.expires) > Date.now()) &&
    (p.product === null || lines.some((l) => products[l.id] === p.product)));
  if (!entry) {
    promoMsg.hidden = false;
    input.setAttribute("aria-invalid", "true");
    return;
  }
  promoMsg.hidden = true;
  input.removeAttribute("aria-invalid");
  promo = { code, entry };
  promoChip.querySelector("[data-code]").textContent = code.toUpperCase();
  promoForm.hidden = true;
  drawTotals();
  openPayment();
});
promoChip.querySelector("button").addEventListener("click", () => removePromo());

document.addEventListener("wizy:currency", () => {
  if (lines.length) {
    drawItems();
    drawTotals();
  }
});
document.addEventListener("wizy:cart", draw);
addEventListener("storage", (e) => {
  if (e.key === "wizy.cart") draw();
});

ready.then(draw, draw);
