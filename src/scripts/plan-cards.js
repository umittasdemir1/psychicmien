// The plan cards on phones (src/pages/[lang]/membership/index.astro): one under the other, the fullest plan first, one of them
// open at a time (the styles fold the others to their first two features). The card tapped stays where it is on the screen while
// one above it folds. On wider screens every card is whole and there is nothing to fold.
const list = document.querySelector(".ms-plans");
const cards = [...list.querySelectorAll(".ms-plan")]; // from the free one up
const phone = matchMedia("(max-width: 760px)");
const FOLD = 225; // as the styles' transition

// the cards stand in the page in the order they are seen, so the keyboard and screen readers follow it
const arrange = () => list.append(...(phone.matches ? [...cards].reverse() : cards));
arrange();
phone.addEventListener("change", arrange);

function holdStill(button) {
  const top = button.closest(".ms-plan").getBoundingClientRect().top, end = performance.now() + FOLD + 80;
  const step = (now) => {
    const moved = button.closest(".ms-plan").getBoundingClientRect().top - top;
    if (Math.abs(moved) >= 1) scrollBy({ top: moved, behavior: "instant" });
    if (now < end) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

for (const card of cards) {
  const button = card.querySelector("[data-fold]");
  button.addEventListener("click", () => {
    const open = !card.hasAttribute("data-open");
    holdStill(button);
    for (const c of cards) {
      const on = c === card && open;
      c.toggleAttribute("data-open", on);
      c.querySelector("[data-fold]").setAttribute("aria-expanded", String(on));
    }
  });
}
