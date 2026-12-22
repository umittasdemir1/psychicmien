// Every card of a list as tall as the tallest of the whole list, also while only some are shown (--card-h, guides.css).
export function evenCards(list) {
  const items = [...list.children];
  let width = 0;
  const measure = () => {
    if (list.clientWidth === width) return;
    width = list.clientWidth;
    const was = items.map((li) => li.hidden);
    for (const li of items) li.hidden = false;
    list.style.removeProperty("--card-h");
    const h = items[0]?.getBoundingClientRect().height ?? 0;
    items.forEach((li, i) => { li.hidden = was[i]; });
    list.style.setProperty("--card-h", `${h}px`);
  };
  measure();
  addEventListener("resize", measure);
  document.fonts?.ready.then(() => { width = 0; measure(); });
}
