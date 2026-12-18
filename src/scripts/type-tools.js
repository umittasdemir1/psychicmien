// Topics and sort over the readings (without JavaScript every reading shows, in the recommended order). Topics: a
// reading shows when it is any of the ticked types; none ticked, all show. Sort: recommended is the page's own order
// (most favourited first); price by the price paid; rating highest first, the recommended order breaking ties.
(() => {
  const grid = document.getElementById("listings");
  const tools = document.querySelector(".list-tools");
  if (!grid || !tools) return;
  tools.classList.add("js-ready");
  const cards = [...grid.querySelectorAll(".listing-card")];
  cards.forEach((c, i) => { c.dataset.rank = String(i); });
  const none = document.getElementById("no-results");
  const boxes = [...tools.querySelectorAll('input[type="checkbox"]')];
  const count = tools.querySelector(".list-count");
  const sortNow = tools.querySelector(".list-sort-now");
  const sortBtns = [...tools.querySelectorAll("[data-sort]")];
  const num = (c, k) => Number(c.dataset[k]) || 0;
  const ORDER = {
    recommended: (a, b) => num(a, "rank") - num(b, "rank"),
    "price-up": (a, b) => num(a, "price") - num(b, "price") || num(a, "rank") - num(b, "rank"),
    "price-down": (a, b) => num(b, "price") - num(a, "price") || num(a, "rank") - num(b, "rank"),
    rating: (a, b) => num(b, "rating") - num(a, "rating") || num(a, "rank") - num(b, "rank"),
  };

  const filter = () => {
    const on = boxes.filter((b) => b.checked).map((b) => b.value);
    cards.forEach((c) => {
      const types = c.dataset.categories.split(" ");
      c.hidden = on.length > 0 && !on.some((t) => types.includes(t));
    });
    none.hidden = cards.some((c) => !c.hidden);
    if (count) { count.hidden = on.length === 0; count.textContent = String(on.length); }
  };
  boxes.forEach((b) => b.addEventListener("change", filter));
  tools.querySelector(".list-clear")?.addEventListener("click", () => { boxes.forEach((b) => { b.checked = false; }); filter(); });

  sortBtns.forEach((btn) => btn.addEventListener("click", () => {
    sortBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    sortNow.textContent = btn.textContent.trim();
    [...cards].sort(ORDER[btn.dataset.sort]).forEach((c) => grid.append(c));
    btn.closest("details").open = false;
  }));
})();
