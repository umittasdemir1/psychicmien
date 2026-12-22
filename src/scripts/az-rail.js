// A dictionary's letters (.az). On a wide screen they stay at the middle of the screen's start edge while the list is
// in view and fade away outside it; on a phone they are one row over the list, held under the top bar while the list
// scrolls (with a shadow only then), that scrolls sideways, and the marked letter is kept in the row's middle (by
// measuring on screen, so it works right to left too).
export function centerLetter(rail, a, smooth) {
  if (rail.scrollWidth <= rail.clientWidth) return;
  const r = rail.getBoundingClientRect();
  const b = a.getBoundingClientRect();
  rail.scrollBy({ left: b.left + b.width / 2 - (r.left + r.width / 2), behavior: smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "auto" });
}

for (const root of document.querySelectorAll(".symbols")) {
  const rail = root.querySelector(".az");
  const list = root.querySelector(".symbols-main");
  if (!rail || !list) continue;
  new IntersectionObserver(([e]) => rail.classList.toggle("shown", e.isIntersecting), { rootMargin: "-45% 0px -45% 0px" }).observe(list);
  const on = rail.querySelector("a.on");
  if (on) centerLetter(rail, on, false);

  const bar = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--bar")) || 0;
  let queued = false;
  const stuck = () => {
    queued = false;
    const held = getComputedStyle(rail).position === "sticky" && rail.getBoundingClientRect().top <= bar() + 0.5;
    rail.classList.toggle("stuck", held);
  };
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(stuck); } }, { passive: true });
  stuck();
}
