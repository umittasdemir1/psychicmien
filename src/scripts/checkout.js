// A reading's checkout page (src/pages/[lang]/checkout/[id].astro). The buyer's answers come from the reading's page
// (kept in this tab by reading-form.js) and are shown in the order summary; without them the buyer is sent back to the
// reading's form. Whop's embedded payment form opens for the reading's plan, with the answers as the payment's metadata.
import { loadAnswers } from "./reading-form.js";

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

function showAnswers() {
  document.querySelectorAll("#checkout-answers [data-field]").forEach((row) => {
    const value = answers[row.dataset.field];
    if (!value) return;
    row.querySelector("dd").textContent = value;
    row.hidden = false;
  });
}

async function openPayment() {
  try {
    await loadWhop();
    const dark = document.documentElement.dataset.theme === "dark";
    const returnUrl = new URL(root.dataset.thanks, location.origin);
    returnUrl.searchParams.set("r", id);
    const handle = window.WhopElements({ locale: root.dataset.locale }).checkout.create({
      plan: root.dataset.plan,
      metadata: metadataOf(answers),
      returnUrl: returnUrl.href,
      locale: root.dataset.locale,
      appearance: { theme: { appearance: dark ? "dark" : "light", accentColor: "red" }, classes: HIDE },
      onError: showError,
    });
    handle.create("checkout").mount("#whop-checkout");
  } catch {
    showError();
  }
}
