// The menu's own lists and their side panel: favorites (heart), and for a member also their coupons (orders: their own page). Cards,
// the menu rows and the panel all follow.
// A guest's favorites are kept in this browser; a member's live only in their account (member.js), changes go there.
// The readings' names, pictures and prices come from /data/saved-{lang}.json (src/lib/saved-data.ts), named by the
// page's <link id="saved-data"> and fetched once; the browser keeps it, so other pages read it from its cache.
import "./old-ids.js";
import { closeMenuUnder, el } from "./dom.js";
import { flatOff, moneyParts, payPrice, payReady, priceNodes } from "./currency.js";
import { member, memberReady, send } from "./member.js";

export let data = {};
export let popular = [];
let loaded = false;
export const isLoaded = () => loaded;
export const ready = fetch(document.getElementById("saved-data").href)
  .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
  .then(async (j) => { await payReady; data = j.items; settle(); popular = j.popular.filter((id) => data[id]); loaded = true; drawSaved(); })
  .catch(() => {});

/** Each reading's price and Whop plan in the currency paid here (src/lib/saved-data.ts keeps them for every one):
 * `now`, `was` (the full price during a sale), `plan` and `fp` (the full-price plan). */
function settle() {
  for (const d of Object.values(data)) {
    d.now = payPrice(d.p);
    d.was = d.w && payPrice(d.w) > d.now ? payPrice(d.w) : null;
    if (d.v) { d.plan = payPrice(d.v); d.fp = payPrice(d.f); }
  }
}

// ---------- the lists: a guest's in this browser, a member's in the account ----------
const STORE = { fav: "wizy.saved.fav" };
// Until 2026-12-20 a guest also had a watchlist: its readings join the favorites, once.
const OLD_WATCH = "wizy.saved.watch";
try {
  const old = JSON.parse(localStorage.getItem(OLD_WATCH) || "null");
  if (Array.isArray(old)) {
    const fav = JSON.parse(localStorage.getItem(STORE.fav) || "[]");
    const ids = new Set(fav.map((it) => it.id));
    localStorage.setItem(STORE.fav, JSON.stringify([...fav, ...old.filter((it) => it && !ids.has(it.id)).map((it) => ({ id: it.id }))]));
  }
  localStorage.removeItem(OLD_WATCH);
} catch { /* private window */ }
const localGet = (k) => {
  try { const v = JSON.parse(localStorage.getItem(STORE[k]) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
};
const localSet = (k, items) => { try { localStorage.setItem(STORE[k], JSON.stringify(items)); } catch {} drawSaved(); };

/** A list, newest first: { id }. Until the readings have arrived every kept id counts; after that only the
 * readings still on sale. */
export const listGet = (k) => (member.on ? member[k] : localGet(k)).filter((it) => !loaded || data[it.id]);

/** A guest's lists, to move into the account at sign-in; then they leave this browser. */
export const guestLists = () => ({ fav: localGet("fav") });
export const forgetGuestLists = () => {
  for (const key of [...Object.values(STORE), OLD_COPY]) try { localStorage.removeItem(key); } catch { /* private window */ }
  drawSaved();
};
// Until 2026-12-20 this browser also held a copy of a member's lists, named by this key (the member's email).
export const OLD_COPY = "wizy.saved.merged";
export const oldCopyOf = () => { try { return localStorage.getItem(OLD_COPY) || ""; } catch { return ""; } };

const setSaved = (k, id, on) => Promise.all([ready, memberReady]).then(() => {
  if (!loaded || !data[id]) return;
  const next = (items) => (on ? [{ id }, ...items.filter((it) => it.id !== id)] : items.filter((it) => it.id !== id));
  if (!member.on) return localSet(k, next(localGet(k)));
  member[k] = next(member[k]);
  drawSaved();
  send(`favorites/${id}`, undefined, on ? "PUT" : "DELETE");
});
const toggleSaved = (k, id) => setSaved(k, id, !listGet(k).some((it) => it.id === id));

// ---------- orders and coupons (members only) ----------
const lang = document.documentElement.lang;
const day = new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", year: "numeric" });
const spent = (c) => !!c.used || (c.expires && c.expires * 1000 < Date.now());
const ordersGet = () => member.orders;
/** Active coupons first, used and expired ones under them. */
const couponsGet = () => [...member.coupons].sort((a, b) => Number(spent(a)) - Number(spent(b)));

// ---------- the side panel (found by its title; the cart shares its frame, .side-drawer) ----------
const dialog = document.querySelector('dialog[aria-labelledby="saved-title"]');
const list = dialog.querySelector(".saved-list"), title = dialog.querySelector("h2");
const icons = dialog.querySelector("#saved-icons").content;
const icon = (name) => icons.querySelector(`[data-icon="${name}"]`).cloneNode(true);
let kind = "fav";
let memberDone = false; // set once the account has answered (or could not), below

const countOf = (k) => (k === "orders" ? ordersGet().length : k === "coupons" ? member.coupons.filter((c) => !spent(c)).length : listGet(k).length);
/** Only the orders show pictures beside their count (user's choice, 2026-12-27). */
const picsOf = (k) => (k === "orders" ? ordersGet().map((o) => o.lines.find((l) => data[l.id])?.id) : [])
  .filter((id) => data[id]).slice(0, 3);

export function drawSaved() {
  const favs = new Set(listGet("fav").map((it) => it.id));
  document.querySelectorAll('[data-save="fav"]').forEach((b) => b.setAttribute("aria-pressed", String(favs.has(Number(b.dataset.id)))));
  for (const k of ["fav", "orders", "coupons"]) {
    const n = countOf(k);
    document.querySelectorAll(`[data-saved="${k}"]`).forEach((row) => {
      row.querySelector(".sv-pics")?.replaceChildren(...picsOf(k).map((id) => el("span", { class: "sv-pic" }, el("img", { src: data[id].img, alt: "", width: "18", height: "18" }))));
      const count = row.querySelector(".sv-count");
      count.textContent = String(n);
      count.classList.toggle("none", !n);
      row.setAttribute("aria-label", `${row.querySelector(":scope > span").textContent}: ${n}`);
    });
  }
  // Orders and coupons are a member's. A signed-in visitor (the API's marker cookie) has the rows from the first paint,
  // with a skeleton in place of the count until the account's things are here; they close at sign-out, or if the
  // account could not be read.
  const waiting = member.on && !member.tag && !memberDone;
  const shown = member.on && (!!member.tag || waiting);
  document.querySelectorAll(".member-only").forEach((w) => {
    w.classList.toggle("is-on", shown);
    w.classList.toggle("is-loading", waiting);
    w.inert = !shown;
  });
  if (dialog.open) {
    if (!shown && kind === "coupons") dialog.close();
    else drawDialog();
  }
}

const empty = (text) => el("li", { class: "saved-empty" }, text);

function savedRow(it) {
  const d = data[it.id];
  const remove = el("button", { type: "button", class: "f-clear", "aria-label": list.dataset.remove, title: list.dataset.remove }, icon("x"));
  const k = kind;
  remove.addEventListener("click", () => setSaved(k, it.id, false));
  return el("li", { class: "saved-row" },
    el("a", { class: "saved-open", href: d.url },
      el("span", { class: "nr-pic" }, el("img", { src: d.img, alt: "", width: "36", height: "36", loading: "lazy" })),
      el("span", { class: "nr-main" }, el("span", { class: "nr-title", lang: "en", dir: "auto" }, d.t)),
      el("span", { class: "saved-nums" }, el("b", {}, ...priceNodes(d)))),
    remove);
}

const pctParts = new Intl.NumberFormat(lang, { style: "percent", maximumFractionDigits: 0 });

/** What a coupon takes off, large: the number, its sign (% or the currency) smaller ("%70", "$5", "₺215"). */
function couponOff(c) {
  return offFigures(c.type === "percent" ? pctParts.formatToParts(c.amount / 100) : moneyParts(flatOff(c)));
}
/** The same figures for a percent (the bell's list, notes.js). */
export const percentOff = (n) => offFigures(pctParts.formatToParts(n / 100));
export function offFigures(parts) {
  return el("span", { class: "coupon-off", dir: "ltr" },
    ...parts.filter((p) => p.type !== "literal" || p.value.trim()).map((p) => el("span", { class: p.type === "percentSign" || p.type === "currency" ? "coupon-sign" : "coupon-num" }, p.value)));
}

/**
 * A coupon: what it takes off in large figures, its code, on which reading and until when, and at the bottom whether it
 * comes on top of sale prices or off the full price; a button copies the code.
 */
function couponRow(c) {
  const parts = [];
  if (c.product && data[c.product]) parts.push(list.dataset.cpOnly.replace("{reading}", data[c.product].t));
  if (c.used) parts.push(list.dataset.cpUsed);
  else if (c.expires && c.expires * 1000 < Date.now()) parts.push(list.dataset.cpExpired);
  else if (c.expires) parts.push(list.dataset.cpUntil.replace("{date}", day.format(new Date(c.expires * 1000))));
  const row = el("li", { class: `saved-row coupon-row${spent(c) ? " is-spent" : ""}` },
    el("div", { class: "saved-open" },
      couponOff(c),
      el("span", { class: "nr-main" },
        el("span", { class: "nr-title coupon-code", translate: "no" }, c.code),
        parts.length ? el("span", { class: "nr-sub", dir: "auto" }, parts.join(" · ")) : "",
        el("span", { class: "nr-sub coupon-kind" }, c.stack === false ? list.dataset.cpFull : list.dataset.cpTop))));
  if (!spent(c)) {
    const copy = el("button", { type: "button", class: "f-clear coupon-copy", "aria-label": list.dataset.cpCopy, title: list.dataset.cpCopy }, icon("copy"), icon("copied"));
    copy.addEventListener("click", () => {
      navigator.clipboard?.writeText(c.code).then(() => {
        copy.classList.add("is-done");
        copy.setAttribute("aria-label", list.dataset.cpCopied);
        setTimeout(() => { copy.classList.remove("is-done"); copy.setAttribute("aria-label", list.dataset.cpCopy); }, 1600);
      }, () => {});
    });
    row.append(copy);
  } else {
    // a used or expired one can be thrown away, for good: the row folds away softly, then the account forgets it
    const bin = el("button", { type: "button", class: "f-clear coupon-copy", "aria-label": list.dataset.cpRemove, title: list.dataset.cpRemove }, icon("trash"));
    bin.addEventListener("click", () => {
      bin.disabled = true;
      row.style.overflow = "clip";
      const fold = row.animate([{ opacity: 1, blockSize: `${row.offsetHeight}px` }, { opacity: 0, blockSize: "0px" }], { duration: 260, easing: "ease", fill: "forwards" });
      fold.finished.then(() => {
        member.coupons = member.coupons.filter((x) => x.code !== c.code);
        drawDialog();
        send("coupons/hide", { code: c.code }, "POST");
      });
    });
    row.append(bin);
  }
  return row;
}

const tell = dialog.querySelector(".saved-tell");
tell.firstElementChild.addEventListener("click", () => dialog.close());
function drawDialog() {
  title.textContent = title.dataset[kind];
  tell.hidden = kind !== "coupons";
  if (kind === "coupons") {
    const coupons = couponsGet();
    list.replaceChildren(...(coupons.length ? coupons.map(couponRow) : [empty(list.dataset.couponsEmpty)]));
  } else {
    const items = listGet(kind).filter((it) => data[it.id]);
    list.replaceChildren(...(items.length ? items.map(savedRow) : [empty(list.dataset.favEmpty)]));
  }
}

export const openSaved = (k) => Promise.all([ready, memberReady]).then(() => {
  kind = k;
  drawDialog();
  if (!dialog.open) dialog.showModal();
  dialog.focus({ focusVisible: false });
});

document.querySelectorAll("[data-save]").forEach((b) => b.addEventListener("click", () => toggleSaved(b.dataset.save, Number(b.dataset.id))));
// from the menu: the list slides in over it, then the menu closes (as the cart)
// (Orders is a link to its own page: it only shows the count here)
document.querySelectorAll("button[data-saved]").forEach((b) => b.addEventListener("click", () => { closeMenuUnder(b); openSaved(b.dataset.saved); }));
dialog.querySelector(".drawer-x").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (e) => {
  const r = dialog.getBoundingClientRect();
  if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog.close();
});
document.addEventListener("wizy:currency", () => { if (dialog.open) drawDialog(); });
document.addEventListener("wizy:member", drawSaved);
// The account answered (or could not): the rows' skeleton gives way to the count, or the rows close.
memberReady.then(() => { memberDone = true; drawSaved(); });
addEventListener("storage", (e) => { if (!member.on && Object.values(STORE).includes(e.key)) drawSaved(); });
drawSaved();
