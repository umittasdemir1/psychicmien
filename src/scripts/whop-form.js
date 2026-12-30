// Whop's embedded payment form, shared by the checkout (checkout.js) and the membership payment (membership-pay.js):
// the page has #checkout (PayForm.astro) with the form's place, its skeleton and the line for a problem.
import { attribution, partnerCode } from "./site/source.js";

const WHOP_SCRIPT = "https://cdn.whop.com/elements/amber/elements.js";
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

// Whop's reason goes to the console, and in `npm run dev` beside the message too; the buyer sees the plain message.
const showError = (err) => {
  if (err) console.error("Whop checkout:", err);
  if (err && import.meta.env.DEV) errorBox.dataset.reason = err.message ?? String(err);
  errorBox.hidden = false;
  frameWrap.classList.add("is-ready");
};

export function closePayment() {
  try {
    handle?.destroy();
  } catch {}
  handle = null;
}

let paymentRun = 0;
/** Opens Whop's form for `items` ({ plan, quantity }), in place of the one open (Whop fixes the code and the metadata when
 * the form is made). Calls can overlap: only the latest one makes a form, so the page never holds two. Paid: on to `thanks`. */
export async function openPayment({ items, promoCode, metadata, thanks = root.dataset.thanks }) {
  const run = ++paymentRun;
  closePayment();
  errorBox.hidden = true;
  frameWrap.classList.remove("is-ready");
  document.getElementById("whop-checkout").replaceChildren();
  try {
    await loadWhop();
    if (run !== paymentRun) return; // a newer call makes the form
    document.getElementById("whop-checkout").replaceChildren();
    const dark = document.documentElement.dataset.theme === "dark";
    const returnUrl = new URL(thanks, location.origin);
    handle = window.WhopElements({ locale: root.dataset.locale }).checkout.create({
      items,
      ...(promoCode ? { promoCode } : {}),
      ...(partnerCode() ? { affiliateCode: partnerCode() } : {}),
      metadata,
      attribution: attribution(),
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

// The confirmation beside the totals (ConsentBox.astro): the payment form stays dimmed and unusable until it is ticked.
const consent = document.getElementById("checkout-consent");
/** Which texts and which sentence the buyer ticks, for the payment's metadata. */
export const consentVersion = () => consent.dataset.version;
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
frameWrap.addEventListener("click", () => { if (!consent.checked) toConsent(); });
lock();
