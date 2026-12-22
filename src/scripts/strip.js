// One-row strips that scroll sideways (Strip.astro): the row fades and shows a chevron on each side that has more, a
// chevron moves it by most of its width, and a mouse can pull it (a finger scrolls it by itself). A pull is not a click
// on the link it ends on. Left and right are the screen's, so it works right to left too.
const calm = matchMedia("(prefers-reduced-motion: reduce)");
for (const strip of document.querySelectorAll("[data-strip]")) {
  const row = strip.querySelector("[data-strip-row]");
  const left = strip.querySelector(".strip-go.left");
  const right = strip.querySelector(".strip-go.right");

  const update = () => {
    const max = row.scrollWidth - row.clientWidth;
    // right to left, scrollLeft runs from 0 (the start, at the right) down to -max
    const at = getComputedStyle(row).direction === "rtl" ? max + row.scrollLeft : row.scrollLeft;
    left.hidden = max < 2 || at < 2;
    right.hidden = max < 2 || at > max - 2;
    strip.classList.toggle("more-left", !left.hidden);
    strip.classList.toggle("more-right", !right.hidden);
    strip.style.setProperty("--row-h", `${row.firstElementChild?.offsetHeight ?? 0}px`);
  };
  const go = (way) => row.scrollBy({ left: way * row.clientWidth * 0.7, behavior: calm.matches ? "auto" : "smooth" });
  left.addEventListener("click", () => go(-1));
  right.addEventListener("click", () => go(1));
  row.addEventListener("scroll", update, { passive: true });
  new ResizeObserver(update).observe(row);
  update();

  let from = null; // where the mouse took hold, and how far the row was scrolled then
  let pulled = false;
  row.addEventListener("dragstart", (e) => e.preventDefault());
  row.addEventListener("pointerdown", (e) => {
    pulled = false;
    if (e.pointerType === "mouse" && e.button === 0 && row.scrollWidth > row.clientWidth) from = { x: e.clientX, left: row.scrollLeft };
  });
  addEventListener("pointermove", (e) => {
    if (!from) return;
    const d = e.clientX - from.x;
    if (Math.abs(d) > 5 && !pulled) { pulled = true; row.classList.add("pulling"); }
    if (pulled) row.scrollLeft = from.left - d;
  });
  const drop = () => { from = null; row.classList.remove("pulling"); };
  addEventListener("pointerup", drop);
  addEventListener("pointercancel", drop);
  row.addEventListener("click", (e) => { if (pulled) { e.preventDefault(); e.stopPropagation(); pulled = false; } }, true);
}
