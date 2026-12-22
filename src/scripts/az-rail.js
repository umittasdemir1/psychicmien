// The letters over a dream dictionary letter's page (.az): one row, held under the top bar while the list scrolls (with
// a shadow only then). Where they do not all fit, the row scrolls sideways and opens with the page's own letter in its
// middle (by measuring on screen, so it works right to left too).
for (const rail of document.querySelectorAll(".az")) {
  const held = rail.closest(".az-bar");
  const on = rail.querySelector("a.on");
  if (on && rail.scrollWidth > rail.clientWidth) {
    const r = rail.getBoundingClientRect();
    const b = on.getBoundingClientRect();
    rail.scrollBy({ left: b.left + b.width / 2 - (r.left + r.width / 2) });
  }

  const bar = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--bar")) || 0;
  let queued = false;
  const stuck = () => {
    queued = false;
    held.classList.toggle("stuck", held.getBoundingClientRect().top <= bar() + 0.5);
  };
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(stuck); } }, { passive: true });
  stuck();
}
