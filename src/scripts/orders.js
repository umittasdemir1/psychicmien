// The orders page (src/pages/[lang]/orders.astro). The list comes with the member's things (site/member.js, from
// GET /me); one order in full (?id=pay_…) from GET /orders/one: its readings, what was sent with them, how it was
// paid, the accepted policies (the agreement window of the account screens) and help: a refund request, or a mail.
// A member's orders are never kept in the browser; the page holds them only while it is open.
import { BLIND } from "./questions.js";
import { member, memberReady, fill } from "./site/member.js";
import { data, popular, ready } from "./site/saved.js";

const root = document.getElementById("orders");
const W = JSON.parse(document.getElementById("orders-words").textContent);
const API = document.getElementById("account-kit")?.dataset.api;
const listView = root.querySelector('[data-view="list"]');
const oneView = root.querySelector('[data-view="one"]');
const list = root.querySelector(".orders-list");
const one = root.querySelector(".order-one");
const icons = document.getElementById("orders-icons").content;
const icon = (name) => icons.querySelector(`[data-icon="${name}"]`).cloneNode(true);

/** A small element builder: attributes (on… are listeners; null and false are left out), then children (flattened). */
function h(tag, attrs, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) n.append(k instanceof Node ? k : String(k));
  return n;
}

const fmt = (s, vars) => s.replace(/\{(\w+)\}/g, (all, k) => (vars[k] ?? all));
const day = new Intl.DateTimeFormat(W.locale, { day: "numeric", month: "long", year: "numeric" });
const dayTime = new Intl.DateTimeFormat(W.locale, { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
const money = (amount, currency) => {
  try { return new Intl.NumberFormat(W.locale, { style: "currency", currency: currency.toUpperCase() }).format(amount); } catch { return `${amount} ${currency.toUpperCase()}`; }
};
/** A reading of the membership (api/src/membership.ts): not in the catalogue, no payment, no refund. */
const isCredit = (o) => o.id.startsWith("cr_");
const shortNo = (id) => id.replace(/^(pay|cr)_/, "").slice(0, 8).toUpperCase();
const METHODS = { apple_pay: "Apple Pay", google_pay: "Google Pay", paypal: "PayPal", link: "Link", klarna: "Klarna", cashapp: "Cash App" };
const methodName = (m) => (!m ? null : m === "card" ? W.card : METHODS[m] ?? m.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()));

/** Where an order stands, in one word: refunded, partly refunded, a refund asked for, delivered (emailed), or paid. */
const stateOf = (o) => (o.status === "refunded" ? "refunded" : o.status === "partly_refunded" ? "partly" : o.asked ? "asked" : o.delivered ? "delivered" : "paid");
const statusPill = (o) => h("span", { class: `order-status s-${stateOf(o)}` }, W[stateOf(o)]);

// the local preview (orders-demo.js): /{lang}/orders/?demo=1 in `npm run dev`; left out of the built site
const DEMO = import.meta.env.DEV && new URLSearchParams(location.search).has("demo");
const demo = DEMO ? import("./orders-demo.js") : null;
const here = (id) => (id ? `?id=${encodeURIComponent(id)}${DEMO ? "&demo=1" : ""}` : DEMO ? "?demo=1" : location.pathname);

async function call(path, body) {
  if (demo) return (await demo).demoCall(path, body);
  const r = await fetch(`${API}/${path}`, body === undefined
    ? { credentials: "include" }
    : { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw Object.assign(new Error(j?.error?.message || `HTTP ${r.status}`), { code: j?.error?.code });
  return j;
}

// ---------- the list ----------
const note = (state) => listView.querySelectorAll(".orders-note").forEach((n) => { n.hidden = n.dataset.state !== state; });

function card(o) {
  const lines = o.lines.filter((l) => data[l.id]);
  const names = lines.map((l) => (l.qty > 1 ? `${data[l.id].t} × ${l.qty}` : data[l.id].t));
  return h("li", {},
    h("button", { type: "button", class: "order-card", onclick: () => openOrder(o.id, true) },
      h("span", { class: "oc-pics", "aria-hidden": "true" },
        lines.length ? lines.slice(0, 3).map((l) => h("img", { src: data[l.id].img, alt: "", width: "48", height: "48", loading: "lazy" })) : icon("package")),
      h("span", { class: "oc-main" },
        h("span", { class: "oc-title", lang: isCredit(o) ? null : "en", dir: "auto" }, (isCredit(o) ? W.compass : names.join(", ")) || fmt(W.number, { n: shortNo(o.id) })),
        h("span", { class: "oc-sub" }, `${day.format(new Date(o.at * 1000))} · #${shortNo(o.id)}`)),
      h("span", { class: "oc-end" }, h("b", { translate: "no" }, isCredit(o) ? W.membership : money(o.total, o.currency)), statusPill(o)),
      icon("chevron-right")));
}

let settled = false; // the account has answered (or could not)
// the readings' names and pictures, and the account's answer (or, in the local preview, the made-up orders)
const init = Promise.all([ready, memberReady, demo]).then(([, , d]) => {
  if (d) Object.assign(member, { on: true, tag: "demo", orders: d.demoOrders(popular.slice(0, 3)) });
  settled = true;
});

function drawList() {
  if (!member.on) { list.replaceChildren(); list.removeAttribute("aria-busy"); note("out"); return; }
  if (!member.tag) { // the account has not answered yet: the soft cards stay; it could not: say so
    if (settled) { list.replaceChildren(); list.removeAttribute("aria-busy"); note("error"); }
    return;
  }
  list.removeAttribute("aria-busy");
  list.replaceChildren(...member.orders.map(card));
  note(member.orders.length ? "" : "empty");
  listView.querySelector(".orders-tell").hidden = !member.orders.length;
}

// ---------- one order ----------
let shown = null; // the order open now (its id), so a late answer for another is dropped

const section = (title, ...kids) => h("section", { class: "os-part" }, h("h2", {}, title), ...kids);
const pairs = (rows) => h("dl", { class: "os-pairs" }, rows.filter(([, v]) => v != null && v !== "").map(([k, v]) => [h("dt", {}, k), h("dd", {}, v)]));

/** The note under the order's head: what its state means for the buyer. */
function stateNote(o) {
  const s = stateOf(o);
  const req = o.request;
  if (s === "refunded") return fmt(W.refundedNote, { amount: money(o.refundedCharged || o.total, o.currency) });
  if (s === "partly") return fmt(W.partlyNote, { amount: money(o.refundedCharged, o.currency) });
  if (s === "asked") return fmt(W.askedNote, { date: day.format(new Date((req?.at ?? o.asked) * 1000)) });
  if (req && req.status === "declined") return fmt(W.answeredNote, { date: day.format(new Date(req.at * 1000)) });
  if (s === "delivered") return fmt(W.deliveredNote, { date: day.format(new Date(o.delivered * 1000)) });
  return W.paidNote;
}

/** What was sent with each reading (name, birth, country, questions), under the reading's name when there are more. */
function sent(o) {
  if (o.forgotten) return h("p", { class: "os-muted" }, W.forgotten);
  if (!o.details?.length) return h("p", { class: "os-muted" }, W.noSent);
  const many = o.lines.length > 1;
  return o.details.map((d, i) => {
    const l = o.lines[i];
    const rows = Object.entries(d).filter(([k, v]) => W.fields[k] && v && !(k === "questions" && v === BLIND)).map(([k, v]) => [W.fields[k], h("span", { class: "os-answer", dir: "auto" }, k === "love" ? W.love[v] ?? v : v)]);
    return h("div", { class: "os-sent" }, many && l && data[l.id] ? h("h3", { lang: "en", dir: "auto" }, data[l.id].t) : null, pairs(rows));
  });
}

/** The readings the member was sent, each folded under its name; a link in them can be tapped. */
function yours(o) {
  if (!o.readings?.length) return null;
  const linked = (text) => text.split(/(https:\/\/[^\s<]+)/).map((s, i) => (i % 2 ? h("a", { href: s, target: "_blank", rel: "noopener" }, s) : s));
  return section(W.yours,
    o.readings.map((r) => {
      const l = o.lines[r.item];
      return h("details", { class: "os-reading" },
        h("summary", {}, h("span", { lang: isCredit(o) ? null : "en", dir: "auto" }, (isCredit(o) ? W.compass : l && data[l.id]?.t) || W.yours), icon("chevron-right")),
        h("div", { class: "os-answer", lang: r.lang, dir: "auto" }, linked(r.text)));
    }),
    h("p", { class: "os-muted" }, fmt(W.yoursUntil, { date: day.format(new Date(Math.min(...o.readings.map((r) => r.until)) * 1000)).replace(/\s*г\.$/, "") })));
}

/** Help: a refund request (while none is open and the order is not refunded) and a mail to support. */
function help(o) {
  const canAsk = !isCredit(o) && o.status !== "refunded" && !(o.request && o.request.status === "open");
  const form = canAsk ? refundForm(o) : null;
  const ask = canAsk ? h("button", { type: "button", class: "btn btn-outline", onclick: () => form.open() }, W.requestRefund) : null;
  const mail = h("a", { class: "btn btn-outline", href: `mailto:${W.support}?subject=${encodeURIComponent(fmt(W.number, { n: shortNo(o.id) }))}` }, W.contact);
  return section(W.help, isCredit(o) ? null : h("p", { class: "os-muted" }, W.helpLead), h("div", { class: "os-actions" }, ask, mail), form?.el);
}

function refundForm(o) {
  const reasons = ["not_received", "wrong_order", "not_happy", "other"];
  const err = h("p", { class: "os-error", role: "alert" });
  const text = h("textarea", { name: "note", rows: "3", maxlength: "1000", placeholder: W.notePh });
  const go = h("button", { type: "submit", class: "btn btn-primary" }, W.send);
  const form = h("form", { class: "os-refund", novalidate: true },
    h("h3", {}, W.refundTitle),
    h("p", { class: "os-muted" }, W.refundLead),
    h("div", { class: "os-reasons", role: "radiogroup" },
      reasons.map((r) => h("label", { class: "os-reason" }, h("input", { type: "radio", name: "reason", value: r }), h("span", {}, W[`reason.${r}`])))),
    h("label", { class: "os-field" }, h("span", {}, W.note), text),
    err,
    h("div", { class: "os-actions" }, go, h("button", { type: "button", class: "btn btn-outline", onclick: () => close() }, W.cancel)));
  const wrap = h("div", { class: "os-fold" }, h("div", {}, form));
  const close = () => { wrap.classList.remove("is-open"); wrap.inert = true; };
  wrap.inert = true;
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const reason = form.querySelector('input[name="reason"]:checked')?.value;
    if (!reason) { err.textContent = W.pickReason; return; }
    err.textContent = "";
    go.disabled = true;
    try {
      const r = await call("orders/refund", { order: o.id, reason, note: text.value });
      fill({ orders: r.orders }); // the list and the menu show "Refund requested"
      await openOrder(o.id, false, W.requestSent);
    } catch (e2) {
      // asked already (another tab) or refunded meanwhile: the order as it stands now says so
      if (e2.code === "ALREADY_ASKED" || e2.code === "ALREADY_REFUNDED") { await openOrder(o.id, false); return; }
      err.textContent = W.failed;
      go.disabled = false;
    }
  });
  return {
    el: wrap,
    open() {
      wrap.inert = false;
      wrap.classList.add("is-open");
      setTimeout(() => wrap.scrollIntoView({ behavior: "smooth", block: "nearest" }), 250);
    },
  };
}

/** The agreement of the order, in the account's own window (loaded the first time it is asked for). */
async function showAgreement(o) {
  const [{ agreementDialog }, words] = await Promise.all([import("./account/profile.js"), import("./account/words.js")]);
  await words.ready;
  if (DEMO) { (await import("./account/demo.js")).demoAgreement({ back: false }); return; }
  agreementDialog({ id: o.agreement, kind: "order", order: o.id, at: o.at }, { back: false });
}

function sheet(o, done = "") {
  return h("article", { class: "order-sheet" },
    done ? h("p", { class: "os-done", role: "status" }, done) : null,
    h("header", { class: "os-head" },
      h("div", {}, h("h1", {}, fmt(W.number, { n: shortNo(o.id) })), h("p", { class: "os-muted" }, dayTime.format(new Date(o.at * 1000)))),
      statusPill(o)),
    h("p", { class: `os-state s-${stateOf(o)}` }, stateNote(o)),
    yours(o),
    section(W.readings, h("ul", { class: "os-lines" }, o.lines.map((l) => {
      const d = data[l.id];
      return h("li", {},
        d ? h("img", { src: d.img, alt: "", width: "56", height: "56", loading: "lazy" }) : h("span", { class: "os-pic" }, icon("package")),
        h("div", {}, d ? h("a", { href: d.url, lang: "en", dir: "auto" }, d.t) : h("span", {}, isCredit(o) ? W.compass : `#${l.id}`), h("small", {}, fmt(W.qty, { n: l.qty }))));
    }))),
    section(W.sent, sent(o)),
    isCredit(o) ? null : section(W.payment, pairs([
      [W.paidAmount, h("b", { translate: "no" }, money(o.total, o.currency))],
      [W.refundedAmount, o.refundedCharged > 0 ? h("span", { translate: "no" }, money(o.refundedCharged, o.currency)) : null],
      [W.method, methodName(o.method)],
      [W.date, dayTime.format(new Date(o.at * 1000))],
      [W.orderId, h("span", { dir: "ltr", translate: "no" }, o.id)],
    ])),
    o.agreement ? h("section", { class: "os-part" },
      h("button", { type: "button", class: "os-row", onclick: () => { showAgreement(o); } }, h("span", {}, W.policies), h("span", { class: "os-row-end" }, W.policiesOpen, icon("chevron-right")))) : null,
    help(o));
}

/** Shows one order: at once what the list knows (a soft sheet), then all of it from the account. */
async function openOrder(id, push, done = "") {
  shown = id;
  if (push) history.pushState({ order: id }, "", here(id));
  listView.classList.remove("is-on");
  listView.hidden = true;
  oneView.hidden = false;
  requestAnimationFrame(() => oneView.classList.add("is-on"));
  if (push) window.scrollTo({ top: 0, behavior: "smooth" });
  if (!one.firstChild || one.dataset.id !== id) { one.replaceChildren(h("div", { class: "order-sheet is-skel", "aria-hidden": "true" }, h("i"), h("i"), h("i"))); one.dataset.id = id; }
  try {
    await init;
    if (!member.on) { showList(false); return; }
    const { order } = await call(`orders/one?id=${encodeURIComponent(id)}`);
    if (shown !== id) return;
    const known = member.orders.find((x) => x.id === id);
    one.replaceChildren(sheet({ ...order, asked: order.request?.status === "open" ? order.request.at : known?.asked ?? null }, done));
  } catch {
    if (shown !== id) return;
    one.replaceChildren(h("p", { class: "orders-note" }, W.error));
  }
}

function showList(push) {
  shown = null;
  if (push) history.pushState({}, "", here(null));
  oneView.classList.remove("is-on");
  oneView.hidden = true;
  listView.hidden = false;
  requestAnimationFrame(() => listView.classList.add("is-on"));
  drawList();
}

oneView.querySelector("[data-back]").addEventListener("click", () => showList(true));
root.querySelector("[data-sign-in]").addEventListener("click", () => document.querySelector(".menu-profile")?.click());
addEventListener("popstate", () => { const id = new URLSearchParams(location.search).get("id"); if (id) openOrder(id, false); else showList(false); });
document.addEventListener("wizy:member", () => { if (!shown) drawList(); });

const first = new URLSearchParams(location.search).get("id");
if (first) openOrder(first, false);
init.then(() => { if (!shown) drawList(); });
