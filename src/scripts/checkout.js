// A reading's checkout page (src/pages/[lang]/checkout/[id].astro). The buyer's answers come from the reading's page
// (kept in this tab by reading-form.js) and are shown in the order summary; without them the buyer is sent back to the
// reading's form. Whop's embedded payment form opens for the reading's plan, with the answers as the payment's metadata.
import { loadAnswers } from "./reading-form.js";
import { money } from "./site/currency.js";

const WHOP_SCRIPT = "https://cdn.whop.com/elements/amber/elements.js";
const PART = 450; // longest metadata value we send; a longer answer is cut into questions_1, questions_2, ...
const REQUIRED = ["name", "birth", "country", "questions"];
// Whop's form starts with its own header (seller logo and name, "Details", the reading's title and price) and offers a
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
const id = root.dataset.id;
const answers = loadAnswers(id);
let handle = null;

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

/** The answers as Whop metadata: string values, the long ones in parts (questions_1, questions_2, ...). */
function metadataOf(a) {
  const meta = { listing_id: id, lang: root.dataset.lang };
  for (const [key, value] of Object.entries(a)) {
    if (!value) continue;
    if (value.length <= PART) meta[key] = value;
    else for (let i = 0; i * PART < value.length; i++) meta[`${key}_${i + 1}`] = value.slice(i * PART, (i + 1) * PART);
  }
  return meta;
}

const showError = () => (errorBox.hidden = false);

if (!answers || REQUIRED.some((k) => !answers[k])) {
  // Opened without the reading's details (a direct visit, another tab): ask them on the reading's page.
  location.replace(root.dataset.back);
} else {
  showAnswers();
  openPayment();
}

// For /checkout/thanks/ (where Whop sends the buyer after paying): which language and reading this tab bought.
try {
  sessionStorage.setItem("wizy-last-checkout", JSON.stringify({ lang: root.dataset.lang, id }));
} catch {}

function showAnswers() {
  document.querySelectorAll("#checkout-answers [data-field]").forEach((row) => {
    const value = answers[row.dataset.field];
    if (!value) return;
    row.querySelector("dd").textContent = value;
    row.hidden = false;
  });
}

/** Opens Whop's form, or opens it again with a promo code (Whop fixes the code when the form is made). */
async function openPayment(promoCode) {
  try {
    handle?.destroy();
  } catch {}
  handle = null;
  document.getElementById("whop-checkout").replaceChildren();
  try {
    await loadWhop();
    const dark = document.documentElement.dataset.theme === "dark";
    const returnUrl = new URL(root.dataset.thanks, location.origin);
    returnUrl.searchParams.set("r", id);
    handle = window.WhopElements({ locale: root.dataset.locale }).checkout.create({
      plan: root.dataset.plan,
      ...(promoCode ? { promoCode } : {}),
      metadata: metadataOf(answers),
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
  } catch {
    showError();
  }
}

// The discount code field in the summary (as shop checkouts). The page knows the active codes only by their SHA-256
// hash (scripts/sync-whop.ts): a code the buyer types is hashed and looked up, the discount and the new total are shown,
// and Whop's form opens again with the code, which Whop itself checks and applies at payment.
const promoForm = document.getElementById("checkout-promo-form");
const promoMsg = document.getElementById("checkout-promo-msg");
const promoChip = document.getElementById("checkout-promo-chip");
const discountRow = document.getElementById("checkout-discount");
const totalEl = document.getElementById("checkout-total");
const promos = JSON.parse(document.getElementById("checkout-promos")?.textContent || "[]");
const price = Number(totalEl?.dataset.price);

async function sha256(text) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

let applied = false;

function showTotal(discount) {
  const total = Math.max(0, Math.round((price - discount) * 100) / 100);
  totalEl.dataset.usd = String(total);
  totalEl.textContent = money(total);
  const d = discountRow.querySelector("[data-discount]");
  d.dataset.usd = String(-discount);
  d.textContent = discount > 0 ? `−${money(discount)}` : "";
  discountRow.hidden = !applied;
}

promoForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = promoForm.elements.namedItem("code");
  const code = input.value.trim();
  if (!code) return;
  const hash = await sha256(code.toLowerCase());
  const promo = promos.find((p) => p.hash === hash && (!p.expires || Date.parse(p.expires) > Date.now()));
  if (!promo) {
    promoMsg.hidden = false;
    input.setAttribute("aria-invalid", "true");
    return;
  }
  promoMsg.hidden = true;
  input.removeAttribute("aria-invalid");
  // A flat discount in another currency than dollars: Whop applies it, the page cannot show its size.
  const discount =
    promo.type === "percent" ? Math.round(price * promo.amount) / 100 : promo.currency === "usd" ? Math.min(price, promo.amount) : 0;
  applied = true;
  showTotal(discount);
  promoChip.querySelector("[data-code]").textContent = code.toUpperCase();
  promoForm.hidden = true;
  openPayment(code);
});

promoChip?.querySelector("button")?.addEventListener("click", () => {
  promoForm.hidden = false;
  promoForm.reset();
  applied = false;
  showTotal(0);
  openPayment();
});
