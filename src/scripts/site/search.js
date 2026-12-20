// Header search (as in solimbic): the icon opens a pill box over the header and a card of results below it. Before
// anything is typed: the most popular readings in a row that scrolls sideways, then this browser's recent searches,
// favorites and watchlist. From two letters on: the readings that match every word typed (name, detail and type, in
// the page's language too), the most popular first. Up/down and Enter work in the list; Enter with nothing picked
// opens the readings page filtered by the words.
import { el, menu, root } from "./dom.js";
import { priceNodes, money } from "./currency.js";
import { data, popular, ready, isLoaded, listGet } from "./saved.js";

const searchBox = document.querySelector("details.search");
const input = searchBox.querySelector(".probe input");
const results = searchBox.querySelector(".name-results");
const RECENT = "wizy.recent";
const recentGet = () => { try { const v = JSON.parse(localStorage.getItem(RECENT) || "[]"); return Array.isArray(v) ? v.filter((id) => data[id]) : []; } catch { return []; } };
const recentPut = (id) => { try { localStorage.setItem(RECENT, JSON.stringify([id, ...recentGet().filter((x) => x !== id)].slice(0, 5))); } catch {} };
const norm = (v) => v.toLocaleLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
let items = [], active = -1;

const groupHead = (g) => el("li", { class: "nr-group", role: "presentation" }, el("span", { class: "nr-group-text" }, results.dataset[g]));
const openItem = (id) => { recentPut(id); searchBox.open = false; location.href = data[id].url; };
const mark = () => {
  results.querySelectorAll(".nr-item").forEach((li, i) => li.classList.toggle("on", i === active));
  const on = results.querySelector(".nr-item.on");
  if (on) { on.scrollIntoView({ block: "nearest" }); input.setAttribute("aria-activedescendant", on.id); } else input.removeAttribute("aria-activedescendant");
};
/** A reading in the list; `short`: only its name (recent searches, favorites, watchlist), the detail line only in results. */
const row = (id, i, short = false) => {
  const d = data[id];
  const li = el("li", { role: "option", class: "nr-item", id: `sr-${i}` },
    el("span", { class: "nr-pic" }, el("img", { src: d.img, alt: "", width: "36", height: "36", loading: "lazy" })),
    el("span", { class: "nr-main" },
      el("span", { class: "nr-name" }, el("span", { class: "nr-title", lang: "en", dir: "auto" }, d.t)),
      d.d && !short ? el("span", { class: "nr-sub", lang: "en", dir: "auto" }, d.d) : null),
    el("span", { class: "nr-val" }, ...priceNodes(d)));
  li.addEventListener("click", () => openItem(id));
  li.addEventListener("mouseenter", () => { active = i; mark(); });
  return li;
};
const reveal = () => {
  const top = results.getBoundingClientRect().top || input.getBoundingClientRect().bottom + 14;
  results.style.height = `${Math.max(200, Math.min(520, Math.floor((visualViewport?.height ?? innerHeight) - top - 24)))}px`;
  results.hidden = false;
  input.setAttribute("aria-expanded", "true");
};
const closeResults = () => { results.hidden = true; input.setAttribute("aria-expanded", "false"); active = -1; };
const popRow = () => {
  const chips = el("div", { class: "nr-pop-row" });
  const arrow = (dir) => {
    const b = el("button", { type: "button", class: `nr-pop-arrow ${dir}`, "aria-label": results.dataset[dir] }, menu.querySelector(dir === "prev" ? ".menu-back svg" : ".menu-chev").cloneNode(true));
    b.querySelector("svg").setAttribute("class", "flip"); // the menu's own chevrons, turned for Arabic
    b.addEventListener("click", () => { if (b.getAttribute("aria-disabled") !== "true") chips.scrollBy({ left: (dir === "prev" ? -1 : 1) * chips.clientWidth * (getComputedStyle(root).direction === "rtl" ? -1 : 1), behavior: "smooth" }); });
    return b;
  };
  const prev = arrow("prev"), next = arrow("next");
  const page = () => {
    const x = Math.abs(chips.scrollLeft), max = chips.scrollWidth - chips.clientWidth - 2;
    prev.setAttribute("aria-disabled", String(x <= 2));
    next.setAttribute("aria-disabled", String(x >= max));
  };
  chips.addEventListener("scroll", page, { passive: true });
  chips.replaceChildren(...popular.map((id) => {
    const d = data[id];
    // The product picture, square with round corners; under it its name (Tarot Reading...), then its price.
    const c = el("button", { type: "button", class: "nr-card", title: d.t, "aria-label": `${d.t}, ${money(d.usd)}` },
      el("span", { class: "nr-card-img" }, el("img", { src: d.img, alt: "", loading: "lazy" })),
      el("span", { class: "nr-card-type", lang: "en", dir: "auto" }, d.t),
      el("span", { class: "nr-card-price" }, ...priceNodes(d)));
    c.addEventListener("click", () => openItem(id));
    return c;
  }));
  const head = groupHead("popular");
  head.append(el("span", { class: "nr-pop-nav" }, prev, next));
  requestAnimationFrame(page);
  return [head, el("li", { class: "nr-pop", role: "presentation" }, el("div", { class: "nr-pop-wrap" }, chips))];
};
const start = () => {
  items = []; active = -1;
  const rows = [];
  for (const [g, ids] of [["recent", recentGet()], ["fav", listGet("fav").map((it) => it.id)], ["watch", listGet("watch").map((it) => it.id)]]) {
    if (!ids.length) continue;
    rows.push(groupHead(g));
    for (const id of ids) { rows.push(row(id, items.length, true)); items.push(id); }
  }
  results.replaceChildren(...popRow(), ...rows);
  reveal();
};
const find = (q) => {
  const words = norm(q).split(/\s+/).filter(Boolean);
  const order = (id) => { const i = popular.indexOf(Number(id)); return i < 0 ? 1e6 : i; };
  items = Object.keys(data).filter((id) => { const text = norm(`${data[id].t} ${data[id].d} ${data[id].s}`); return words.every((w) => text.includes(w)); })
    .sort((a, b) => order(a) - order(b)).map(Number);
  active = items.length ? 0 : -1;
  results.replaceChildren(...(items.length ? [groupHead("results"), ...items.map(row)] : [el("li", { class: "nr-empty" }, results.dataset.none)]));
  mark();
  reveal();
};
// The readings arrive with /data/saved-{lang}.json: a search opened before that waits for them (usually a few ms).
const update = () => {
  if (!isLoaded()) { ready.then(() => { if (isLoaded() && searchBox.open) update(); }); return; }
  const q = input.value.trim();
  q.length < 2 ? start() : find(q);
};

// The browser reports the box opening a frame late, so the bar showed before the results card: the icon opens the box
// itself and draws the card in the same frame.
searchBox.querySelector("summary").addEventListener("click", (e) => {
  e.preventDefault();
  searchBox.open = !searchBox.open;
  if (searchBox.open) update();
});
searchBox.addEventListener("toggle", () => { if (!searchBox.open) closeResults(); else if (results.hidden) update(); });
input.addEventListener("input", update);
input.addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    if (!items.length) return;
    e.preventDefault();
    active = (active + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
    mark();
  } else if (e.key === "Enter" && active >= 0 && items[active]) {
    e.preventDefault();
    openItem(items[active]);
  }
});
// The X in the box: it clears what is typed, and closes the search when the box is empty.
searchBox.querySelector(".probe-go").addEventListener("click", () => {
  if (!input.value) { searchBox.open = false; searchBox.querySelector("summary").focus(); return; }
  input.value = "";
  update();
  input.focus();
});
