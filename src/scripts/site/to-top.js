// Back to the top (ToTop.astro): shown once the page is scrolled further than one screen.
const button = document.querySelector(".to-top");
if (button) {
  const draw = () => button.classList.toggle("is-in", scrollY > innerHeight);
  ["scroll", "resize", "pageshow"].forEach((k) => addEventListener(k, draw, { passive: true }));
  draw();
  button.addEventListener("click", () => scrollTo({ top: 0 })); // smooth, or at once where less motion is asked for (base.css)
}
