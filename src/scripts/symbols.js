// The coffee cup symbol dictionary: a letter shows only its own symbols ("All" shows every one again), and the box
// narrows the list to the symbols whose name contains what is typed (over all letters).
import { evenCards } from "./even-cards.js";

const root = document.querySelector("[data-symbols]");
if (root) {
  const box = root.querySelector(".symbol-find");
  const list = root.querySelector(".symbol-list");
  const items = [...list.children];
  const none = root.querySelector(".symbol-none");
  const links = [...root.querySelectorAll(".dream-letters a")];
  const lang = document.documentElement.lang || "en";

  const show = (letter, q) => {
    let shown = 0;
    for (const li of items) {
      li.hidden = !((!letter || li.dataset.letter === letter) && (!q || li.dataset.name.includes(q)));
      if (!li.hidden) shown++;
    }
    for (const a of links) {
      const on = a.dataset.letter === letter;
      a.classList.toggle("on", on);
      if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    }
    none.hidden = shown > 0;
  };

  for (const a of links) a.addEventListener("click", (e) => { e.preventDefault(); box.value = ""; show(a.dataset.letter, ""); });
  box.addEventListener("input", () => show("", box.value.trim().toLocaleLowerCase(lang)));

  evenCards(list);
}
