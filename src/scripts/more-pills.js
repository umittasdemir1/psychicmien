// Long lists of pills (ul.tags[data-rows]): only the first rows show, the last place in the last row being a "+"
// that opens as many rows again each time; once all show, the "+" goes. Without scripts every pill shows.
import Plus from "./plus-icon.js";

for (const ul of document.querySelectorAll("ul.tags[data-rows]")) {
  const step = Number(ul.dataset.rows) || 4;
  const items = [...ul.children];
  const more = document.createElement("li");
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "pills-more";
  btn.setAttribute("aria-label", ul.dataset.more || "More");
  btn.innerHTML = Plus;
  more.append(btn);
  let rows = step;

  const rowOf = (el, tops) => tops.indexOf(el.offsetTop);
  const layout = (fresh) => {
    for (const li of items) li.hidden = false;
    more.remove();
    const tops = [...new Set(items.map((li) => li.offsetTop))];
    if (tops.length <= rows) return;
    // hide what falls past the last row, then make room for the "+" in that row
    for (const li of items) li.hidden = rowOf(li, tops) >= rows;
    ul.append(more);
    let shown = items.filter((li) => !li.hidden);
    while (shown.length && more.offsetTop > tops[rows - 1]) { shown.pop().hidden = true; }
    if (fresh) for (const li of fresh) if (!li.hidden) { li.classList.remove("pill-in"); void li.offsetWidth; li.classList.add("pill-in"); }
  };
  btn.addEventListener("click", () => {
    const before = new Set(items.filter((li) => !li.hidden));
    rows += step;
    layout(items.filter((li) => !before.has(li)));
  });
  let w = ul.clientWidth;
  new ResizeObserver(() => { if (ul.clientWidth !== w) { w = ul.clientWidth; layout(); } }).observe(ul);
  layout();
}
