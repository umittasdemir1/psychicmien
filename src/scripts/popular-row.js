// The chevrons move the row by one screenful; each greys out at its end.
(() => {
  const row = document.getElementById("feat-row");
  const [prev, next] = document.querySelectorAll(".feat-arrow");
  const rtl = getComputedStyle(row).direction === "rtl";
  const update = () => {
    const x = Math.abs(row.scrollLeft), max = row.scrollWidth - row.clientWidth - 2;
    prev.setAttribute("aria-disabled", String(x <= 2));
    next.setAttribute("aria-disabled", String(x >= max));
  };
  [prev, next].forEach((b) => b.addEventListener("click", () => {
    if (b.getAttribute("aria-disabled") === "true") return;
    row.scrollBy({ left: Number(b.dataset.dir) * (rtl ? -1 : 1) * row.clientWidth, behavior: "smooth" });
  }));
  row.addEventListener("scroll", update, { passive: true });
  addEventListener("resize", update);
  update();
})();
