// The dream dictionary's search box: at the first keystroke it loads every dream's name and address
// (/data/dreams-{lang}.json), then lists the dreams whose name holds what is typed (those that start with it first).
const root = document.querySelector("[data-dream-find]");
if (root) {
  const box = root.querySelector("input");
  const out = root.querySelector(".dream-find-list");
  const lang = document.documentElement.lang || "en";
  let all = null;
  let loading = null;
  const load = () => (loading ??= fetch(root.dataset.src).then((r) => r.json()).then((d) => { all = d.map(([n, h]) => [n, h, n.toLocaleLowerCase(lang)]); }).catch(() => { loading = null; }));
  const show = () => {
    const q = box.value.trim().toLocaleLowerCase(lang);
    if (!q || !all) { out.hidden = true; out.replaceChildren(); return; }
    const hits = all.filter((x) => x[2].includes(q)).sort((a, b) => (b[2].startsWith(q) ? 1 : 0) - (a[2].startsWith(q) ? 1 : 0)).slice(0, 12);
    out.replaceChildren(...(hits.length ? hits.map(([n, h]) => { const li = document.createElement("li"); const a = document.createElement("a"); a.href = h; a.textContent = n; li.append(a); return li; }) : [Object.assign(document.createElement("li"), { className: "dream-find-none", textContent: root.dataset.none })]));
    out.hidden = false;
  };
  box.addEventListener("focus", load, { once: true });
  box.addEventListener("input", () => { if (all) show(); else load()?.then(show); });
  box.addEventListener("keydown", (e) => { if (e.key === "Enter") { const a = out.querySelector("a"); if (a) { e.preventDefault(); location.href = a.href; } } });
}
