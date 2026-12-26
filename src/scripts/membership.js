// The membership page (src/pages/[lang]/membership/index.astro): the plans' buttons for who is looking, and a member's own
// part above them: the reading that waits (asked for with a name and the relationship, both kept after the first time), the
// next payment, another plan from the next payment day, cancelling and taking it back. What is true comes from the
// members API each time; nothing is kept in the browser. ?joined=1: back from paying, waits for the payment's confirmation.
import { call, known, signIn } from "./membership-api.js";
import { inCurrency as money } from "./site/currency.js";
import { el } from "./site/dom.js";
import { member } from "./site/member.js";

const root = document.getElementById("membership");
const W = JSON.parse(document.getElementById("membership-words").textContent);
const fold = root.querySelector("[data-mine]");
const own = fold.querySelector(".ms-own");
const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (all, k) => vars[k] ?? all);
const day = (s) => new Intl.DateTimeFormat(W.locale, { day: "numeric", month: "long", year: "numeric" }).format(new Date(s * 1000)).replace(/\s*г\.$/, ""); // Russian's "г." would end the sentence twice
// a member's own part is in the currency their membership began in, whatever the page shows
const priceOf = (m, tier) => money(W.prices[tier][m.currency] ?? W.prices[tier].USD, W.prices[tier][m.currency] ? m.currency : "USD");
const nextPrice = (m) => (m.price ? money(m.price, m.currency) : priceOf(m, m.nextTier ?? m.tier));
const LOVE = ["single", "together", "married", "complicated", "apart"];

let state = { membership: null, payments: [] };
let asked = null; // the order just made of the waiting reading
let step = null; // "cancel" or the plan chosen: asked once more before it is done
let love = null, name = "";

const button = (text, run, kind = "outline") => {
  const b = el("button", { type: "button", class: `btn btn-${kind}` }, text);
  b.addEventListener("click", () => run(b));
  return b;
};
const line = (text, cls = "") => el("p", cls ? { class: cls } : {}, text);

/** One change: the buttons rest while it runs, a problem is said in place. */
async function act(path, body, after) {
  own.setAttribute("aria-busy", "true");
  own.querySelector(".ms-error")?.remove();
  try {
    const r = await call(path, body);
    step = null;
    after?.(r);
    state = { ...state, ...r };
    draw();
  } catch (e) {
    own.append(line(e.code === "REFUSED" ? W.errRefused : W.errOther, "ms-error"));
  } finally {
    own.removeAttribute("aria-busy");
  }
}

/** The waiting reading: the name and the relationship (kept ones already chosen), then the button. */
function readingPart(m) {
  if (asked) return el("div", { class: "ms-part" }, line(W.asked), el("a", { class: "link-arrow", href: `${W.orders}?id=${asked}` }, W.seeOrder));
  if (!m.ready) return null;
  love ??= m.profile?.love ?? null;
  name ||= m.profile?.name ?? "";
  const input = el("input", { type: "text", autocomplete: "name", maxlength: "80", placeholder: W.yourName, "aria-label": W.yourName });
  input.value = name;
  const go = button(W.ask, () => act("membership/reading", { name: name.trim(), love }, (r) => { asked = r.order; }), "primary");
  const check = () => { go.disabled = !name.trim() || !love; };
  input.addEventListener("input", () => { name = input.value; check(); });
  const pills = LOVE.map((k) => {
    const b = el("button", { type: "button", role: "radio", "aria-checked": String(love === k) }, W[k]);
    b.addEventListener("click", () => {
      love = k;
      pills.forEach((p, i) => p.setAttribute("aria-checked", String(LOVE[i] === k)));
      check();
    });
    return b;
  });
  check();
  return el("div", { class: "ms-part" }, el("h2", {}, W.ready), input, el("div", { class: "ms-love", role: "radiogroup", "aria-label": W.love }, ...pills), go);
}

function planPart(m) {
  const tier = W[m.tier], until = day(m.until);
  if (step) {
    const cancel = step === "cancel";
    return el("div", { class: "ms-part" },
      line(cancel ? fill(W.cancelAsk, { date: until }) : fill(W.switchAsk, { tier: W[step], date: until, price: priceOf(m, step) })),
      // once per member; cancelling stays one tap away, beside it
      cancel && m.offer ? line(fill(W.offer, { date: until, price: money(m.offer.price, m.currency), full: nextPrice(m) })) : null,
      el("div", { class: "ms-row" },
        cancel && m.offer ? button(fill(W.stay, { percent: m.offer.percent }), () => act("membership/stay", {}), "primary") : null,
        button(cancel ? W.yesCancel : W.yesSwitch, () => (cancel ? act("membership/cancel", {}) : act("membership/change", { tier: step })), "primary"),
        button(W.no, () => { step = null; draw(); })));
  }
  const late = m.status !== "active";
  return el("div", { class: "ms-part" },
    el("h2", {}, tier),
    late ? line(W.late) : null,
    late || m.ready || m.cancel && !m.next ? null : line(fill(W.nextReading, { date: day(m.next) })),
    !late && !m.ready && m.cancel && !m.next ? line(W.noNext) : null,
    late ? null : line(m.cancel ? fill(W.endsOn, { date: until }) : fill(W.nextPayment, { date: until, price: nextPrice(m) })),
    m.nextTier ? line(fill(W.changeOn, { tier: W[m.nextTier], date: until, price: nextPrice(m) })) : null,
    el("div", { class: "ms-row" },
      late && m.manage ? el("a", { class: "btn btn-primary", href: m.manage, target: "_blank", rel: "noopener" }, W.fixCard) : null,
      m.nextTier ? button(fill(W.keep, { tier }), () => act("membership/change", { tier: m.tier })) : null,
      m.cancel ? button(W.resume, () => act("membership/resume", {}), "primary") : button(W.cancel, () => { step = "cancel"; draw(); })));
}

const paymentsPart = () => (state.payments.length
  ? el("details", { class: "ms-pays" }, el("summary", {}, W.payments),
      el("ul", {}, ...state.payments.map((p) => el("li", {}, el("span", {}, day(p.at)), el("span", { translate: "no" }, money(p.amount, p.currency)), p.refunded > 0 ? el("span", {}, W.refunded) : null))))
  : null);

let drawnOnce = false;
function show(...parts) {
  const put = () => own.replaceChildren(...parts.filter(Boolean));
  // a new content fades in over the old one; the first simply unfolds
  if (drawnOnce && document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(put);
  else put();
  drawnOnce = true;
  fold.inert = false;
  fold.classList.add("is-on");
}

/** The page as `state` says; `first` stands above the member's part. */
function draw(first = null) {
  const m = state.membership;
  root.querySelectorAll(".ms-plan").forEach((card) => {
    const tier = card.dataset.tier, mine = m ? tier === m.tier : member.on && tier === "free";
    card.classList.toggle("is-mine", mine);
    card.querySelector("[data-current]").hidden = !mine;
    const choose = card.querySelector("[data-choose], [data-join]"), change = card.querySelector("[data-switch]");
    choose.hidden = tier === "free" ? member.on : !!m;
    if (change) change.hidden = !m || mine || m.cancel || m.status !== "active" || m.nextTier === tier;
  });
  if (m) show(first, readingPart(m), planPart(m), paymentsPart());
}

root.querySelector("[data-join]").addEventListener("click", signIn);
root.querySelectorAll("[data-switch]").forEach((b) => b.addEventListener("click", () => {
  step = b.closest("[data-tier]").dataset.tier;
  draw();
  own.scrollIntoView({ behavior: "smooth", block: "center" });
}));

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Back from paying: the payment provider tells the API within seconds; asked every 2 s for a minute. */
async function joined() {
  const url = new URL(location.href);
  if (!url.searchParams.has("joined") || !member.on) return false;
  const paid = url.searchParams.get("status") !== "failed";
  ["joined", "status", "payment"].forEach((k) => url.searchParams.delete(k));
  history.replaceState(history.state, "", url);
  if (!paid) return false;
  show(line(W.confirming));
  for (let i = 0; i < 30; i++) {
    try { state = await call("membership"); } catch { /* asked again */ }
    if (state.membership) { draw(line(W.welcome, "ms-welcome")); return true; }
    await wait(2000);
  }
  show(line(W.slow));
  return true;
}

let loaded = null;
async function load() {
  if (loaded === member.on) return;
  loaded = member.on;
  if (await joined()) return;
  state = { membership: member.on ? member.membership : null, payments: [] };
  draw();
  if (!state.membership) return;
  try { state = await call("membership"); draw(); } catch { /* what came with the page stays */ }
}
known.then(load);
document.addEventListener("wizy:member", () => known.then(load)); // signed in or out on this page
