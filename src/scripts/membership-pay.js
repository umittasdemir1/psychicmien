// The membership's payment page (src/pages/[lang]/membership/pay.astro): the plan in the address, the day of the second
// payment, and Whop's form (whop-form.js) once the members API has said that this member may start one.
import { call, known, signIn } from "./membership-api.js";
import { inCurrency, payCurrency, payReady } from "./site/currency.js";
import { member } from "./site/member.js";
import { visitSource } from "./site/source.js";
import { closePayment, consentVersion, openPayment } from "./whop-form.js";

const page = document.getElementById("membership-pay");
const form = document.getElementById("checkout");
const plan = new URLSearchParams(location.search).get("plan") === "premium" ? "premium" : "plus";
const sum = page.querySelector(`[data-plan="${plan}"]`);
sum.hidden = false;
const then = sum.querySelector("[data-then]");
then.textContent = then.dataset.then.replace("{date}", new Intl.DateTimeFormat(page.dataset.localeTag, { day: "numeric", month: "long" }).format(Date.now() + 30 * 86400_000));

/** Shows the form, or the note that stands in its place. */
function only(note) {
  form.hidden = !!note;
  page.querySelectorAll("[data-note]").forEach((n) => { n.hidden = n.dataset.note !== note; });
  if (note) closePayment();
}

let asked = null;
async function start() {
  if (asked === member.on) return;
  asked = member.on;
  if (!member.on) return only("out");
  only(null);
  try {
    await payReady;
    const r = await call("membership/start", { tier: plan, currency: payCurrency() });
    // what the form will charge, should the API see another country than the page did
    sum.querySelectorAll("[data-pay-price]").forEach((n) => { n.textContent = inCurrency(r.price, r.currency); });
    await openPayment({ items: [{ plan: r.plan, quantity: 1 }], metadata: { member: r.member, lang: form.dataset.lang, consent: consentVersion(), ...(visitSource() && { source: visitSource() }) } });
  } catch (e) {
    only(e.code === "ALREADY_MEMBER" ? "have" : "error");
  }
}
page.querySelector("[data-sign-in]").addEventListener("click", signIn);
known.then(start);
document.addEventListener("wizy:member", () => known.then(start));
