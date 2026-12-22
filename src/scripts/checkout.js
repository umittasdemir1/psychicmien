// The checkout page (src/pages/[lang]/checkout/index.astro): the cart (site/cart.js) as the order summary, and Whop's
// embedded payment form for the whole cart: one item per reading, with its quantity, in one payment. The answers go
// with the payment as metadata, line by line, so Mien finds them on the order. An empty cart shows the way back to the
// readings. A change to the cart (in its panel, here or in another tab) draws the page again.
import { el } from "./site/dom.js";
import { currencyCode, money } from "./site/currency.js";
import { data } from "./site/saved.js";
import { cartGet, cartReady } from "./site/cart.js";
import { member } from "./site/member.js";
import { promoLinkCode } from "./site/promo-link.js";

const WHOP_SCRIPT = "https://cdn.whop.com/elements/amber/elements.js";
// Whop's metadata: at most 40 string pairs, each value at most 512 characters (tried against Whop, 2026-12-19). A
// longer answer is cut into parts: per line at most 8 pairs (reading, name, birth, country, questions in 2, second
// person in 2), so the cart's 4 lines, the language, the member's tag and the accepted texts take at most 35.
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
const frameWrap = document.getElementById("checkout-frame-wrap");
const { promos, products } = JSON.parse(document.getElementById("checkout-promos").textContent);
const fieldNames = JSON.parse(document.getElementById("checkout-answers").dataset.fields);
const promoForm = document.getElementById("checkout-promo-form");
const promoMsg = document.getElementById("checkout-promo-msg");
const promoChip = document.getElementById("checkout-promo-chip");
const promoKind = document.getElementById("checkout-promo-kind");
const discountRow = document.getElementById("checkout-discount");
const totalEl = document.getElementById("checkout-total");

let lines = [];
let promo = null; // the code taken: { code, entry }
let handle = null;

const round = (n) => Math.round(n * 100) / 100;
// Two ways to price the cart: at the sale price (the usual plans), or at the full price (fp: the full-price plans),
// paid when a coupon is taken off the full price instead of the sale (entry.full). `full` picks the way.
const unitOf = (l, full) => (full ? (data[l.id].was ?? data[l.id].usd) : data[l.id].usd);
const lineSumOf = (l, full) => round(unitOf(l, full) * l.qty);
const subtotalOf = (full) => round(lines.reduce((sum, l) => sum + lineSumOf(l, full), 0));
const fullNow = () => !!promo?.entry.full;
const lineSum = (l) => lineSumOf(l, fullNow());
const subtotal = () => subtotalOf(fullNow());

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
 * answers as "n_name", ...; a long answer in parts ("n_questions_1", "n_questions_2", ...). A member's payment also
 * carries their signed tag, so the order lands in their account (Orders; api/src/webhook.ts). */
function metadata() {
  const meta = { lang: root.dataset.lang };
  if (member.on && member.tag) meta.member = member.tag;
  // the terms, refund and delivery texts the buyer accepted (the payment form opens only after the box is ticked)
  meta.consent = document.getElementById("checkout-consent").dataset.version;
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
  frameWrap.classList.add("is-ready");
};

/** Opens Whop's form for the cart, or opens it again with a promo code (Whop fixes the code when the form is made).
 * Calls can overlap (the cart drawn, then a code from a link at once): only the latest one makes a form, so the page
 * never holds two. */
let paymentRun = 0;
/** The least a payment can be (USD): below it Whop offers no way to pay. */
const MIN_CHARGE = 1;
async function openPayment() {
  const run = ++paymentRun;
  try {
    handle?.destroy();
  } catch {}
  handle = null;
  errorBox.hidden = true;
  frameWrap.classList.remove("is-ready");
  document.getElementById("whop-checkout").replaceChildren();
  try {
    await loadWhop();
    if (run !== paymentRun) return; // a newer call makes the form
    document.getElementById("whop-checkout").replaceChildren();
    const dark = document.documentElement.dataset.theme === "dark";
    const returnUrl = new URL(root.dataset.thanks, location.origin);
    handle = window.WhopElements({ locale: root.dataset.locale }).checkout.create({
      items: lines.map((l) => ({ plan: fullNow() ? data[l.id].fp : data[l.id].plan, quantity: l.qty })),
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
    // Our skeleton stands in for Whop's own loading face until the whole form is in: Whop says it is ready, then its
    // card fields, address search and payment buttons load inside it (they tell us nothing, but Whop's frame keeps
    // talking to the page and resizing while they do). So: once ready, wait for 1.2 s without a word or a resize
    // from Whop. At worst the form shows after 12 s.
    const shown = handle;
    const reveal = () => { if (handle === shown) frameWrap.classList.add("is-ready"); };
    setTimeout(reveal, 12000);
    const settle = () => {
      let timer = setTimeout(done, 1200);
      const again = () => { clearTimeout(timer); timer = setTimeout(done, 1200); };
      const onMessage = (e) => { if (/\.whop\.com$/.test(new URL(e.origin || "null", location.href).hostname)) again(); };
      const watch = new ResizeObserver(again);
      function done() { watch.disconnect(); removeEventListener("message", onMessage); reveal(); }
      watch.observe(document.getElementById("whop-checkout"));
      addEventListener("message", onMessage);
    };
    handle.create("checkout", { onReady: settle }).mount("#whop-checkout");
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
      el("dl", {}, ...Object.entries(fieldNames).filter(([k]) => l.a?.[k]).map(([k, label]) =>
        el("div", {}, el("dt", {}, label), el("dd", { dir: "auto" }, l.a[k])))))));
}

/** The discount a promo code gives this cart: on every line, or only on its own reading's lines. A flat discount in
 * another currency than dollars: Whop applies it, the page cannot show its size. */
function discountOf(entry) {
  const base = round(lines.filter((l) => entry.product === null || products[l.id] === entry.product).reduce((s, l) => s + lineSumOf(l, !!entry.full), 0));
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
  const now = JSON.stringify(cartGet());
  if (now === drawn) return;
  drawn = now;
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
  // nor one that no longer suits the cart as it is now (too low, or no longer better than the sale)
  if (promo && whyNot(promo.entry)) removePromo(false);
  drawItems();
  drawAnswers();
  drawTotals();
  showSummary();
  openPayment();
}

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
    type: c.type, amount: c.amount, currency: (c.currency ?? "usd").toLowerCase(),
    product: c.product ? (products[c.product] ?? "none") : null,
    expires: c.expires ? new Date(c.expires * 1000).toISOString() : null, newOnly: false,
    ...(c.stack === false ? { full: true } : {}),
  };
}

async function findEntry(code) {
  const own = memberEntry(code);
  if (own) return live(own) && fitsCart(own) ? own : null;
  const hash = await sha256(code.toLowerCase());
  return promos.find((p) => p.hash === hash && live(p) && fitsCart(p)) ?? null;
}

/**
 * Why a code cannot be taken for this cart, or null. The total with it is the sale price less the code, or (a code off
 * the full price) the full price less the code. "low": under what Whop can charge, so the form could not be paid;
 * "better": a code off the full price that does not beat the sale price the buyer already has; "invalid": a code off
 * the full price for a reading without a full-price plan yet.
 */
function whyNot(entry) {
  if (entry.full && lines.some((l) => !data[l.id].fp)) return "invalid";
  const total = round(subtotalOf(!!entry.full) - discountOf(entry));
  if (total < MIN_CHARGE) return "low";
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
  promo = { code, entry };
  promoChip.querySelector("[data-code]").textContent = code.toUpperCase();
  promoKind.textContent = entry.full ? promoKind.dataset.full : promoKind.dataset.top;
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

document.addEventListener("wizy:currency", () => {
  if (lines.length) {
    drawItems();
    drawTotals();
  }
});
document.addEventListener("wizy:cart", () => cartReady.then(draw));
cartReady.then(draw, draw);
// A code brought in a link (?code=…, kept by site/promo-link.js) is tried once the cart is drawn; a member's own
// coupons arrive with the account, so it is tried again then.
const linkCode = promoLinkCode();
if (linkCode) {
  const tryLink = () => { if (!promo && lines.length) applyCode(linkCode, true); };
  cartReady.then(tryLink, () => {});
  document.addEventListener("wizy:member", tryLink);
}

// The exchange rate window (the underlined words under the totals): each reading's price in the chosen currency and in
// dollars, the total, the site's rate and its date, then why Whop's form can show a slightly different amount. Drawn
// when it opens, so it follows the cart, the code and the currency of that moment. In dollars only one price column.
const fxDialog = document.querySelector(".fx-dialog");
const usdFmt = new Intl.NumberFormat(document.documentElement.lang, { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol" });
function drawFx() {
  const local = currencyCode() !== "USD";
  const row = (name, amount, tag = "td") => el("tr", {},
    el(tag === "th" ? "th" : "td", tag === "th" ? { scope: "row" } : { lang: "en", dir: "auto" }, name),
    local ? el("td", { class: "fx-local" }, money(amount)) : null,
    el("td", {}, usdFmt.format(amount)));
  fxDialog.querySelectorAll(".fx-local").forEach((n) => { n.hidden = !local; });
  fxDialog.querySelector("tbody").replaceChildren(...lines.map((l) =>
    row(l.qty > 1 ? `${data[l.id].t} × ${l.qty}` : data[l.id].t, lineSum(l))));
  const discount = promo ? discountOf(promo.entry) : 0;
  fxDialog.querySelector("tfoot").replaceChildren(row(fxDialog.dataset.total, Math.max(0, round(subtotal() - discount)), "th"));
  const date = new Intl.DateTimeFormat(document.documentElement.lang, { day: "numeric", month: "long", year: "numeric" })
    .format(new Date(`${fxDialog.dataset.fxDate}T12:00:00Z`));
  const rate = fxDialog.querySelector(".fx-rate");
  rate.hidden = !local;
  rate.textContent = fxDialog.dataset.rateLabel.replace("{rate}", `1 USD = ${money(1)}`).replace("{date}", date);
}
document.querySelector(".checkout-fx-open")?.addEventListener("click", () => { drawFx(); fxDialog.showModal(); });
fxDialog.querySelector(".fx-dialog-x").addEventListener("click", () => fxDialog.close());
fxDialog.addEventListener("click", (e) => { if (e.target === fxDialog) fxDialog.close(); });

// The digital-reading confirmation under the totals: the payment form stays dimmed and unusable until it is ticked.
const consent = document.getElementById("checkout-consent");
const frame = document.getElementById("whop-checkout");
const payLine = document.getElementById("checkout-pay-line");
const hint = document.getElementById("checkout-lock-hint");
const lock = () => {
  payLine.classList.toggle("is-open", consent.checked);
  hint.inert = consent.checked;
  payLine.querySelector(".checkout-secure").setAttribute("aria-hidden", String(!consent.checked));
  frame.classList.toggle("is-locked", !consent.checked);
  frame.inert = !consent.checked;
  frame.setAttribute("aria-disabled", String(!consent.checked));
};
consent.addEventListener("change", lock);
// The hint, or a click on the dimmed form, shows the tick box and puts the focus on it.
// The page scrolls only when the box is out of sight; either way the box glows softly for a moment.
const toConsent = () => {
  const box = consent.closest("label");
  const r = box.getBoundingClientRect();
  if (r.top < 0 || r.bottom > innerHeight) box.scrollIntoView({ behavior: "smooth", block: "center" });
  consent.focus({ preventScroll: true });
  box.classList.remove("is-called");
  void box.offsetWidth;
  box.classList.add("is-called");
};
hint.addEventListener("click", toConsent);
document.getElementById("checkout-frame-wrap").addEventListener("click", () => { if (!consent.checked) toConsent(); });
lock();
