// The coffee cup symbol dictionary: the box narrows the list to the symbols whose name contains what is typed.
const root = document.querySelector("[data-symbols]");
if (root) {
  const box = root.querySelector(".symbol-find");
  const items = [...root.querySelectorAll(".symbol-list li")];
  const none = root.querySelector(".symbol-none");
  const lang = document.documentElement.lang || "en";
  box.addEventListener("input", () => {
    const q = box.value.trim().toLocaleLowerCase(lang);
    let shown = 0;
    for (const li of items) {
      const on = !q || li.dataset.name.includes(q);
      li.hidden = !on;
      if (on) shown++;
    }
    none.hidden = shown > 0;
  });
}
