// The rising sign page: reads the birth date, time and city, works out the ascendant (ascendant.js) and shows it with its text.
// Nothing leaves the browser. The cities load when somebody first comes to their box.
import { ascendant, momentOf } from "./ascendant.js";
import { showSign } from "./sign-pick.js";

const form = document.getElementById("rising"), W = JSON.parse(document.getElementById("rising-words").textContent);
const city = document.getElementById("rising-city"), list = document.getElementById("rising-cities");
const error = form.querySelector(".rising-error"), result = document.getElementById("rising-result");
const country = new Intl.DisplayNames([W.locale], { type: "region" });
const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (all, k) => vars[k] ?? all);
/** Without accents and capitals, so "sanliurfa" finds "Şanlıurfa". */
const plain = (s) => s.toLocaleLowerCase(W.locale).normalize("NFD").replace(/\p{M}/gu, "").replaceAll("ı", "i").replace(/[أإآ]/g, "ا").replaceAll("ё", "е").replace(/[-'’]/g, " ");

let data = null, chosen = null, active = -1;
async function cities() {
  data ??= fetch(W.cities).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
    .then((d) => ({ zones: d.zones, all: d.cities.map((c) => ({ c, keys: [plain(c[0]), c[1] ? plain(c[1]) : ""] })) }));
  try { return await data; } catch (e) { data = null; throw e; }
}
const label = (c) => [c[0], c[6], country.of(c[2])].filter(Boolean).join(", ");
const close = () => { list.hidden = true; active = -1; city.setAttribute("aria-expanded", "false"); city.removeAttribute("aria-activedescendant"); };
function choose(c) { chosen = c; city.value = label(c); close(); }

async function find() {
  const asked = city.value, q = plain(asked.trim());
  if (!q) return close();
  let all;
  try { ({ all } = await cities()); } catch { return say(W.errLoad); }
  if (city.value !== asked || document.activeElement !== city) return; // typed on meanwhile
  const starts = [], within = [];
  for (const { c, keys } of all) {
    if (keys.some((k) => k.startsWith(q))) starts.push(c);
    else if (within.length < 8 && keys.some((k) => k.includes(` ${q}`))) within.push(c);
    if (starts.length === 8) break;
  }
  const found = [...starts, ...within].slice(0, 8);
  list.replaceChildren(...(found.length ? found.map((c, i) => {
    const li = Object.assign(document.createElement("li"), { id: `rising-city-${i}`, className: "rising-city", textContent: label(c) });
    li.setAttribute("role", "option");
    li.addEventListener("pointerdown", (e) => e.preventDefault()); // the box keeps the focus
    li.addEventListener("click", () => choose(c));
    return li;
  }) : [Object.assign(document.createElement("li"), { className: "dream-find-none", textContent: W.none })]));
  active = -1;
  list.hidden = false;
  city.setAttribute("aria-expanded", "true");
}
city.addEventListener("focus", () => { cities().catch(() => {}); }, { once: true });
city.addEventListener("input", () => { chosen = null; find(); });
city.addEventListener("blur", close);
city.addEventListener("keydown", (e) => {
  const rows = [...list.querySelectorAll(".rising-city")];
  if (list.hidden || !rows.length) return;
  if (e.key === "Escape") return close();
  if (e.key === "Enter") { e.preventDefault(); rows[Math.max(active, 0)].click(); return; }
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  e.preventDefault();
  active = (active + (e.key === "ArrowDown" ? 1 : active < 0 ? 0 : -1) + rows.length) % rows.length;
  rows.forEach((r, i) => r.setAttribute("aria-selected", String(i === active)));
  rows[active].scrollIntoView({ block: "nearest" });
  city.setAttribute("aria-activedescendant", rows[active].id);
});

// a full box hands over to the next
const boxes = [...form.querySelectorAll(".rising-boxes input")];
boxes.forEach((b, i) => b.addEventListener("input", () => {
  b.value = b.value.replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).replace(/\D/g, "");
  if (b.value.length === b.maxLength) (boxes[i + 1] ?? city).focus();
}));

function say(text) { error.textContent = text; error.hidden = !text; }

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  say("");
  const [day, month, year, hour, minute] = boxes.map((b) => (b.value === "" ? NaN : +b.value));
  const date = new Date(Date.UTC(year, month - 1, day));
  if (!(year >= 1900) || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day || date > Date.now()) { boxes[0].focus(); return say(W.errDate); }
  if (!(hour < 24 && minute < 60)) { boxes[3].focus(); return say(W.errTime); }
  if (!chosen) { city.focus(); return say(W.errPlace); }
  const { zones } = await cities();
  const at = ascendant(momentOf(year, month, day, hour, minute, zones[chosen[5]]), chosen[3], chosen[4]);
  const n = Math.floor(at / 30) % 12, within = at % 30, [sign, name] = W.signs[n];
  result.querySelectorAll("[data-art]").forEach((a) => { a.hidden = a.dataset.art !== sign; });
  result.querySelector("[data-title]").textContent = fill(W.title, { sign: name });
  result.querySelector("[data-degree]").textContent = fill(W.degree, { sign: name, degree: Math.floor(within) });
  const edge = result.querySelector("[data-edge]");
  edge.hidden = within > 1 && within < 29;
  if (!edge.hidden) edge.textContent = fill(W.edge, { sign: W.signs[(n + (within <= 1 ? 11 : 1)) % 12][1] });
  showSign(sign);
  result.hidden = false;
  result.focus({ preventScroll: true });
  result.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
});
