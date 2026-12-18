// Category filter and header search (?q=): progressive enhancement, every reading is visible without JavaScript.
(() => {
  const bar = document.querySelector(".type-picks");
  const cards = [...document.querySelectorAll("#listings .listing-card")];
  const none = document.getElementById("no-results");
  if (!bar) return;
  bar.classList.add("js-ready");
  // The pictures in rows of equal length (measured once the choice shows): as many in a row as the room holds (7rem
  // each at least), then spread evenly over the rows that takes (12: one row, 6 + 6, 4 + 4 + 4, ...).
  const even = () => {
    const n = bar.children.length, gap = 12, least = 112;
    const fit = Math.max(1, Math.floor((bar.clientWidth + gap) / (least + gap)));
    bar.style.setProperty("--per", String(Math.ceil(n / Math.ceil(n / fit))));
  };
  even();
  addEventListener("resize", even);
  const fold = (s) => s.toLocaleLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  const params = new URLSearchParams(location.search);
  let words = fold(params.get("q") || "").split(/\s+/).filter(Boolean);
  const search = document.querySelector(".search-bar input");
  if (search && params.get("q")) search.value = params.get("q");
  const apply = (f) => {
    const btn = bar.querySelector(`[data-filter="${f}"]`) ? f : "";
    bar.querySelectorAll("[data-filter]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filter === btn)));
    cards.forEach((c) => {
      const text = fold(c.dataset.search);
      c.hidden = (!!btn && !c.dataset.categories.split(" ").includes(btn)) || !words.every((w) => text.includes(w));
    });
    none.hidden = cards.some((c) => !c.hidden);
    return btn;
  };
  // Old links may still carry ?c=<type> (the types have their own pages now); the header search sends ?q=<words>.
  apply(params.get("c") || "");
  bar.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-filter]");
    if (!btn) return;
    // Choosing a type starts a fresh browse: the search words are dropped.
    words = [];
    const f = apply(btn.dataset.filter);
    const url = new URL(location.href);
    url.searchParams.delete("q");
    f ? url.searchParams.set("c", f) : url.searchParams.delete("c");
    history.replaceState(null, "", url);
  });
})();
