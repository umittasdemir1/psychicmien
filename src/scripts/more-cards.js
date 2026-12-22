// A letter's dreams, 30 at a time: the button shows the next 30, and goes once all show. A dream reached by its address
// (#id, from the search box or a related dream) is shown whichever place it holds. Without scripts every dream shows.
import { evenCards } from "./even-cards.js";

const STEP = 30;
const list = document.querySelector("[data-more-cards]");
const btn = document.querySelector("[data-more-btn]");
if (list && btn) {
  const items = [...list.children];
  evenCards(list);
  let shown = 0;
  const show = (n) => {
    shown = Math.min(items.length, n);
    items.forEach((li, i) => { li.hidden = i >= shown; });
    btn.parentElement.hidden = shown >= items.length;
  };
  const toHash = () => {
    let id = "";
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { /* not one of ours */ }
    const i = id ? items.findIndex((li) => li.id === id) : -1;
    if (i < 0) return;
    if (i >= shown) show(Math.ceil((i + 1) / STEP) * STEP);
    items[i].scrollIntoView({ block: "start" });
  };
  btn.addEventListener("click", () => {
    const next = items[shown];
    show(shown + STEP);
    next.tabIndex = -1;
    next.focus({ preventScroll: true }); // the keyboard goes on from the first new card
  });
  show(STEP);
  toHash();
  addEventListener("hashchange", toHash);
}
