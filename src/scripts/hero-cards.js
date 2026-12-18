// The hero cards. Pressed: the card turns over (and back). Under a mouse it tilts toward the pointer. Phones: the
// cards are a deck (data-pos 0 in front); a swipe or a dot brings the next one forward.
(() => {
  const box = document.querySelector(".hero-cards");
  const cards = [...box.querySelectorAll(".aff")];
  const dots = [...box.querySelectorAll(".aff-dot")];
  let front = 0, swiped = false;
  const place = (i) => {
    front = (i + cards.length) % cards.length;
    cards.forEach((c, k) => { c.dataset.pos = String((k - front + cards.length) % cards.length); });
    dots.forEach((d, k) => d.toggleAttribute("aria-current", k === front));
  };
  // Wide screens: the card the mouse reaches comes to the top of the pile and stays there until the mouse reaches
  // another one (dropping back on leaving made it flicker at its edge as it lifted and grew).
  const wide = matchMedia("(min-width: 861px)");
  let topZ = 2;
  wide.addEventListener("change", () => cards.forEach((c) => c.style.removeProperty("z-index")));
  cards.forEach((c) => {
    const btn = c.querySelector(".aff-btn");
    c.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "mouse" && wide.matches) c.style.zIndex = String(++topZ);
    });
    btn.addEventListener("click", () => {
      if (swiped) return;
      const on = !c.classList.contains("turned");
      c.classList.toggle("turned", on);
      btn.setAttribute("aria-pressed", String(on));
    });
    btn.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const r = btn.getBoundingClientRect();
      btn.style.setProperty("--tilt-x", `${(((e.clientY - r.top) / r.height) - 0.5) * -10}deg`);
      btn.style.setProperty("--tilt-y", `${(((e.clientX - r.left) / r.width) - 0.5) * 10}deg`);
    });
    btn.addEventListener("pointerleave", () => { btn.style.removeProperty("--tilt-x"); btn.style.removeProperty("--tilt-y"); });
  });
  dots.forEach((d, k) => d.addEventListener("click", () => place(k)));
  let x0 = null;
  box.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") { x0 = e.clientX; swiped = false; } });
  box.addEventListener("pointerup", (e) => {
    if (x0 == null) return;
    const dx = e.clientX - x0;
    x0 = null;
    if (Math.abs(dx) < 40) return;
    swiped = true;
    setTimeout(() => { swiped = false; }, 50);
    const rtl = getComputedStyle(box).direction === "rtl";
    place(front + ((dx < 0) !== rtl ? 1 : -1));
  });
  box.addEventListener("pointercancel", () => { x0 = null; });
})();
