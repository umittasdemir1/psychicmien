// Favorites (heart) and watchlist (bookmark): reading ids kept in this browser, newest first. The watchlist also keeps
// the price when added, to show the change since. Cards, the menu rows and the dialog all follow.
// The readings' names, pictures and prices come from /data/saved-{lang}.json (src/lib/saved-data.ts), named by the
// page's <link id="saved-data"> and fetched once; the browser keeps it, so other pages read it from its cache.
import { el, menu } from "./dom.js";
import { money, priceNodes } from "./currency.js";

export let data = {};
export let popular = [];
let loaded = false;
export const isLoaded = () => loaded;
export const ready = fetch(document.getElementById("saved-data").href)
  .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
  .then((j) => { data = j.items; popular = j.popular.filter((id) => data[id]); loaded = true; drawSaved(); })
  .catch(() => {});

const STORE = { fav: "wizy.saved.fav", watch: "wizy.saved.watch" };
// Until the readings have arrived every kept id counts; after that only the readings still on sale.
export const listGet = (k) => {
  try { const v = JSON.parse(localStorage.getItem(STORE[k]) || "[]"); return Array.isArray(v) ? v.filter((it) => !loaded || data[it.id]) : []; } catch { return []; }
};
const listSet = (k, items) => { try { localStorage.setItem(STORE[k], JSON.stringify(items)); } catch {} drawSaved(); };
/** Signed in, every change also goes to the account (src/scripts/account/state.js sets `change`). */
export const savedHooks = { change: null };
const toggleSaved = (k, id) => ready.then(() => {
  if (!loaded) return;
  const items = listGet(k), i = items.findIndex((it) => it.id === id);
  if (i >= 0) items.splice(i, 1); else items.unshift({ id, usd: data[id].usd });
  listSet(k, items);
  savedHooks.change?.(k, id, i < 0);
});
/** The account's list in its order (reading ids): the watchlist keeps the price it was added at when this browser has it. */
export const replaceList = (k, ids) => {
  const known = new Map(listGet(k).map((it) => [it.id, it]));
  listSet(k, ids.map((id) => known.get(id) ?? { id, usd: data[id]?.usd ?? null }));
};

// A member's lists come from their account (account/state.js), and this browser holds only a copy. `ACCOUNT_LISTS`
// names whose they are; when the member is signed out, here or because the session ended, the copy goes.
export const ACCOUNT_LISTS = "wizy.saved.merged";
export const accountListsOf = () => { try { return localStorage.getItem(ACCOUNT_LISTS) || ""; } catch { return ""; } };
export const forgetAccountLists = () => {
  replaceList("fav", []);
  replaceList("watch", []);
  try { localStorage.removeItem(ACCOUNT_LISTS); } catch { /* private window */ }
};

// The saved list's own window (found by its title: other windows share its frame, .glass-dialog).
const dialog = document.querySelector('dialog[aria-labelledby="saved-title"]');
const list = dialog.querySelector(".saved-list"), title = dialog.querySelector("h2");
let kind = "fav";

export function drawSaved() {
  for (const k of ["fav", "watch"]) {
    const items = listGet(k), ids = new Set(items.map((it) => it.id));
    document.querySelectorAll(`[data-save="${k}"]`).forEach((b) => b.setAttribute("aria-pressed", String(ids.has(Number(b.dataset.id)))));
    document.querySelectorAll(`[data-saved="${k}"]`).forEach((row) => {
      row.querySelector(".sv-pics").replaceChildren(...items.filter((it) => data[it.id]).slice(0, 3).map((it) => el("span", { class: "sv-pic" }, el("img", { src: data[it.id].img, alt: "", width: "18", height: "18" }))));
      const count = row.querySelector(".sv-count");
      count.textContent = String(items.length);
      count.classList.toggle("none", !items.length);
      row.setAttribute("aria-label", `${row.querySelector(":scope > span").textContent}: ${items.length}`);
    });
  }
  if (dialog.open) drawDialog();
}

function drawDialog() {
  const items = listGet(kind);
  title.textContent = title.dataset[kind];
  if (!items.length) { list.replaceChildren(el("li", { class: "saved-empty" }, list.dataset[kind === "fav" ? "favEmpty" : "watchEmpty"])); return; }
  list.replaceChildren(...items.filter((it) => data[it.id]).map((it) => {
    const d = data[it.id];
    const pct = kind === "watch" && it.usd && d.usd ? (d.usd / it.usd - 1) * 100 : null;
    const change = kind !== "watch" ? null : el("span", { class: `saved-ch ${pct == null || Math.abs(pct) < 0.05 ? "none" : pct > 0 ? "up" : "down"}` },
      pct == null || Math.abs(pct) < 0.05 ? "0%" : `${pct > 0 ? "+" : ""}${pct.toFixed(Math.abs(pct) < 10 ? 1 : 0)}%`);
    const remove = el("button", { type: "button", class: "f-clear", "aria-label": list.dataset.remove, title: list.dataset.remove }, dialog.querySelector(".ta-x svg").cloneNode(true));
    remove.addEventListener("click", () => listSet(kind, listGet(kind).filter((x) => x.id !== it.id)));
    return el("li", { class: "saved-row" },
      el("a", { class: "saved-open", href: d.url },
        el("span", { class: "nr-pic" }, el("img", { src: d.img, alt: "", width: "36", height: "36", loading: "lazy" })),
        el("span", { class: "nr-main" }, el("span", { class: "nr-title", lang: "en", dir: "auto" }, d.t),
          kind === "watch" ? el("span", { class: "nr-sub" }, list.dataset.since.replace("{price}", money(it.usd))) : null),
        el("span", { class: "saved-nums" }, el("b", {}, ...priceNodes(d)), change)),
      remove);
  }));
}

const openSaved = (k) => ready.then(() => { kind = k; drawDialog(); dialog.showModal(); dialog.focus({ focusVisible: false }); });

document.querySelectorAll("[data-save]").forEach((b) => b.addEventListener("click", () => toggleSaved(b.dataset.save, Number(b.dataset.id))));
document.querySelectorAll("[data-saved]").forEach((b) => b.addEventListener("click", () => openSaved(b.dataset.saved)));
dialog.querySelector(".ta-back").addEventListener("click", () => dialog.close());
dialog.querySelector(".ta-x").addEventListener("click", () => { dialog.close(); menu.open = false; });
dialog.addEventListener("click", (e) => {
  const r = dialog.getBoundingClientRect();
  if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog.close();
});
document.addEventListener("wizy:currency", () => { if (dialog.open) drawDialog(); });
addEventListener("storage", (e) => { if (Object.values(STORE).includes(e.key)) drawSaved(); });
drawSaved();
