// The coffee cup symbol dictionary: the box narrows the list to the symbols whose name contains what is typed; the
// letters at the side jump to their symbols, and the letter of the symbols at the top of the screen is shown large.
import { centerLetter } from "./az-rail.js";

const root = document.querySelector("[data-symbols]");
if (root) {
  const box = root.querySelector(".symbol-find");
  const items = [...root.querySelectorAll(".symbol-list li")];
  const none = root.querySelector(".symbol-none");
  const rail = root.querySelector(".az");
  const links = [...rail.querySelectorAll("a")];
  const lang = document.documentElement.lang || "en";

  // the current letter: the first symbol card whose middle is still below the sticky bar (the row mostly in view)
  const bar = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--bar")) || 32;
  let current = "";
  const mark = () => {
    // on phones the letters are a row at the top: what is under them is not "on screen"
    const top = getComputedStyle(rail).position === "sticky" ? rail.getBoundingClientRect().bottom + 8 : bar() + 16;
    const li = items.find((x) => { if (x.hidden) return false; const r = x.getBoundingClientRect(); return r.top + r.height / 2 > top; });
    const l = li?.dataset.letter ?? "";
    if (l === current) return;
    current = l;
    for (const a of links) a.classList.toggle("on", a.dataset.letter === l);
    // on phones the letters are one row that scrolls sideways: keep this letter in its middle
    const on = links.find((a) => a.dataset.letter === l);
    if (on) centerLetter(rail, on, true);
  };
  let queued = false;
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; mark(); }); } }, { passive: true });
  mark();


  // a tap on a letter: to its first symbol shown (the search may have hidden the first one)
  rail.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (!a) return;
    e.preventDefault();
    const li = items.find((x) => !x.hidden && x.dataset.letter === a.dataset.letter);
    li?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  });

  box.addEventListener("input", () => {
    const q = box.value.trim().toLocaleLowerCase(lang);
    let shown = 0;
    const have = new Set();
    for (const li of items) {
      const on = !q || li.dataset.name.includes(q);
      li.hidden = !on;
      if (on) { shown++; have.add(li.dataset.letter); }
    }
    for (const a of links) a.classList.toggle("off", !have.has(a.dataset.letter));
    none.hidden = shown > 0;
    current = "";
    mark();
  });
}
