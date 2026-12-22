// The "which reading" quiz: one question at a time, then the reading type with the most points (ties: the site's order
// of types) and the next two. Data from #quiz-data (weights by answer, the types and their words).
const root = document.querySelector("[data-quiz]");
const data = JSON.parse(document.getElementById("quiz-data")?.textContent || "null");
if (root && data) {
  const steps = [...root.querySelectorAll("[data-step]")];
  const result = root.querySelector("[data-result]");
  const picked = [];
  const show = (el) => {
    for (const s of [...steps, result]) s.hidden = s !== el;
    el.querySelector("button, a")?.focus({ preventScroll: true });
  };
  const finish = () => {
    const score = Object.fromEntries(data.order.map((c) => [c, 0]));
    for (const a of picked) for (const [c, w] of Object.entries(data.weights[a] || {})) if (c in score) score[c] += w;
    const ranked = data.order.filter((c) => score[c] > 0).sort((a, b) => score[b] - score[a] || data.order.indexOf(a) - data.order.indexOf(b));
    const best = ranked[0] ?? data.order[0];
    const r = data.results.find((x) => x.id === best);
    const img = result.querySelector("[data-r-img]");
    if (r.img) { img.src = r.img; img.hidden = false; } else img.hidden = true;
    result.querySelector("[data-r-name]").textContent = r.name;
    result.querySelector("[data-r-text]").textContent = r.text;
    result.querySelector("[data-r-link]").href = r.href;
    const also = ranked.slice(1, 3).map((c) => data.results.find((x) => x.id === c)).filter(Boolean);
    const list = result.querySelector("[data-r-also]");
    list.replaceChildren(...also.map((x) => { const li = document.createElement("li"); const a = document.createElement("a"); a.href = x.href; a.textContent = x.name; li.append(a); return li; }));
    list.hidden = result.querySelector("[data-r-also-head]").hidden = also.length === 0;
    show(result);
  };
  root.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const i = steps.findIndex((s) => !s.hidden);
    if (b.dataset.answer) {
      picked[i] = b.dataset.answer;
      picked.length = i + 1;
      if (i + 1 < steps.length) show(steps[i + 1]); else finish();
    } else if ("back" in b.dataset) show(steps[Math.max(0, i - 1)]);
    else if ("again" in b.dataset) { picked.length = 0; show(steps[0]); }
  });
}
