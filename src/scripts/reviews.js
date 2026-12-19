// A quote too long for its card ends in "…"; the card then opens the whole review in a window.
(() => {
  const list = document.querySelector(".reviews"), dialog = document.querySelector(".review-dialog");
  if (!list || !dialog) return;
  const body = dialog.querySelector(".review-dialog-body");
  const open = (fig) => {
    body.replaceChildren(fig.cloneNode(true));
    body.querySelector(".review").removeAttribute("tabindex");
    body.querySelector(".review").removeAttribute("role");
    body.querySelector(".review").removeAttribute("aria-label");
    dialog.showModal();
  };
  const mark = () => list.querySelectorAll(".review").forEach((fig) => {
    const p = fig.querySelector("blockquote p");
    const cut = p.scrollHeight > p.clientHeight + 1;
    fig.classList.toggle("cut", cut);
    if (cut) { fig.tabIndex = 0; fig.setAttribute("role", "button"); fig.setAttribute("aria-label", list.dataset.more); }
    else { fig.removeAttribute("tabindex"); fig.removeAttribute("role"); fig.removeAttribute("aria-label"); }
  });
  list.addEventListener("click", (e) => {
    const fig = e.target.closest(".review.cut");
    if (fig && !e.target.closest("a")) open(fig);
  });
  list.addEventListener("keydown", (e) => {
    const fig = e.target.closest?.(".review.cut");
    if (fig && e.target === fig && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); open(fig); }
  });
  dialog.querySelector(".review-dialog-x").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  addEventListener("resize", mark);
  document.fonts?.ready.then(mark);
  mark();
})();

// On a reading's page the reviews are a row under the photo: chevrons over its end, shown only when the cards do not
// all fit, move it by a view; each greys out at its end.
(() => {
  const row = document.getElementById("product-review-row");
  const nav = document.querySelector(".product-reviews-nav");
  if (!row || !nav) return;
  const [prev, next] = nav.querySelectorAll(".rv-arrow");
  const rtl = getComputedStyle(row).direction === "rtl";
  // Also fades the row's edge on the side where more cards wait.
  const update = () => {
    const x = Math.abs(row.scrollLeft), max = row.scrollWidth - row.clientWidth - 2;
    nav.classList.toggle("off", max <= 0);
    prev.setAttribute("aria-disabled", String(x <= 2));
    next.setAttribute("aria-disabled", String(x >= max));
    row.classList.toggle("more-before", x > 2);
    row.classList.toggle("more-after", x < max);
  };
  [prev, next].forEach((b) => b.addEventListener("click", () => {
    if (b.getAttribute("aria-disabled") === "true") return;
    row.scrollBy({ left: Number(b.dataset.dir) * (rtl ? -1 : 1) * row.clientWidth, behavior: "smooth" });
  }));
  row.addEventListener("scroll", update, { passive: true });
  // Measured again whenever the row or a card changes size (styles or fonts arriving late, a turned phone), so the
  // chevrons never stay hidden while a card is cut off.
  const watch = new ResizeObserver(update);
  watch.observe(row);
  [...row.children].forEach((li) => watch.observe(li));
  document.fonts?.ready.then(update);
  update();
})();
