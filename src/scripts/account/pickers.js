// The two choosers of the details, as solimbic's, built from the search card's parts (a pill, the result card and its
// rows): the date of birth (day, month and year in three columns) and the country (typed into, each with its round
// flag, public/images/flags). Each keeps its choice in `.value`.
import { friendly } from "./api.js";
import { clearBtn, h, icon, toast } from "./ui.js";
import { LANGS, LOCALE, t } from "./words.js";

const COUNTRIES = "AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW".split(" ");
const flagImg = (c) => h("img", { class: "cp-flag", src: `/images/flags/${c.toLowerCase()}.svg`, alt: "", width: "22", height: "22", loading: "lazy", decoding: "async" });

/**
 * The date of birth, YYYY-MM-DD: a pill with the date in the page's language; it opens three columns to tap. Each
 * opening starts afresh (day, month and year to pick, near the date already set); once all three are picked the date
 * is set and the card closes by itself. Closed half-way, the date stays as it was.
 */
export function datePicker(value) {
  const d = { value: value || "" };
  let [y, m, dd] = (value || "").split("-").map(Number);
  let pick = {}; // this opening's choices
  const face = h("span", { class: "pp-face" });
  const btn = h("button", { type: "button", class: "pp-btn", "aria-haspopup": "dialog", "aria-expanded": "false" }, face);
  const panel = h("div", { class: "dp-panel" });
  const wrap = h("div", { class: "dp-wrap", hidden: true }, panel);
  const monthName = (i) => new Intl.DateTimeFormat(LOCALE, { month: "long" }).format(new Date(2000, i, 1));
  const top = new Date().getFullYear() - 18; // the youngest who may join
  const clear = clearBtn(() => { y = m = dd = undefined; draw(); close(); });
  const draw = () => {
    const full = !!(y && m && dd);
    clear.hidden = !full;
    d.el?.classList.toggle("filled", full);
    d.value = full ? `${y}-${String(m).padStart(2, "0")}-${String(dd).padStart(2, "0")}` : "";
    face.textContent = full ? new Intl.DateTimeFormat(LOCALE, { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(y, m - 1, dd)) : t("choose");
    face.classList.toggle("empty", !full);
  };
  const col = (key, items, near) => {
    const list = h("ul", { class: "dp-col", role: "listbox" }, items.map(([v, label]) =>
      h("li", { role: "option", class: `nr-item${pick[key] === v ? " on" : ""}`, "aria-selected": String(pick[key] === v), "data-v": v,
        onmousedown: (e) => { e.preventDefault(); pick[key] = v; fill(false); if (pick.d && pick.m && pick.y) done(); } },
        h("span", { class: "nr-title" }, label))));
    list.dataset.near = String(near ?? "");
    return list;
  };
  const fill = (scroll) => {
    const days = new Date(pick.y || y || 2000, pick.m || m || 1, 0).getDate();
    if (pick.d > days) pick.d = days;
    const lists = [
      col("d", Array.from({ length: days }, (_, i) => [i + 1, String(i + 1)]), dd),
      col("m", Array.from({ length: 12 }, (_, i) => [i + 1, monthName(i)]), m),
      col("y", Array.from({ length: top - 1899 }, (_, i) => [top - i, String(top - i)]), y ?? top - 12),
    ];
    // a redraw keeps each column where it was scrolled; a new opening centres it on the date set (or a likely year)
    const kept = [...panel.children].map((c) => c.scrollTop);
    panel.replaceChildren(...lists);
    lists.forEach((c, i) => {
      if (!scroll) { c.scrollTop = kept[i] ?? 0; return; }
      c.querySelector(`[data-v="${c.dataset.near}"]`)?.scrollIntoView({ block: "center" });
    });
  };
  // the last tap shows for a moment, then the date is set and the card fades out
  const done = () => { y = pick.y; m = pick.m; dd = pick.d; draw(); setTimeout(close, 180); };
  const close = () => {
    if (wrap.hidden || wrap.classList.contains("out")) return;
    btn.setAttribute("aria-expanded", "false");
    wrap.classList.add("out");
    setTimeout(() => { wrap.hidden = true; wrap.classList.remove("out"); }, 160);
  };
  btn.addEventListener("click", () => {
    if (!wrap.hidden) return close();
    pick = {};
    wrap.hidden = false;
    btn.setAttribute("aria-expanded", "true");
    fill(true);
  });
  // the press is judged where it starts: a row redrawn by its own press still counts as inside
  document.addEventListener("mousedown", (e) => { if (!wrap.hidden && !e.composedPath().includes(d.el)) close(); });
  btn.addEventListener("keydown", (e) => { if (e.key === "Escape" && !wrap.hidden) { e.preventDefault(); e.stopPropagation(); close(); } });
  d.el = h("div", { class: "pp dp" }, h("span", { class: "pp-field" }, btn, clear), wrap);
  draw();
  return d;
}

/** The language we write to a member in, as the menu's language pills. `onPick(code, name)` may refuse by throwing. */
export function langPicker(selected, onPick) {
  const picker = { value: selected, el: h("div", { class: "pref-langs contact-langs", role: "group", "aria-label": t("contactLang") }) };
  const draw = () => picker.el.replaceChildren(...LANGS.map(([code, name, flag]) => h("button", {
    type: "button", lang: code, translate: "no", class: `hashtag pref-lang${code === picker.value ? " on" : ""}`, "aria-pressed": String(code === picker.value), "aria-label": name, title: name,
    onclick: async () => {
      if (code === picker.value) return;
      try { await onPick?.(code, name); picker.value = code; draw(); } catch (e) { toast(friendly(e), "alert"); }
    },
  }, h("img", { class: "flag", src: flag, alt: "", width: "20", height: "20" }), code.toUpperCase())));
  draw();
  return picker;
}

/**
 * The country: typed into like the search box (the flag in front); the list under it is the search card's. Arrows move,
 * Enter picks, Esc closes. The browser's own country is chosen at first.
 */
export function countryPicker(selected) {
  let names;
  try { names = new Intl.DisplayNames([LOCALE], { type: "region" }); } catch { names = { of: (c) => c }; }
  const nameOf = (c) => names.of(c) || c;
  const rows = COUNTRIES.map((c) => [c, nameOf(c)]).sort((a, b) => a[1].localeCompare(b[1], LOCALE));
  const guess = selected || (navigator.language.split("-")[1] || "").toUpperCase();
  const picker = { value: COUNTRIES.includes(guess) ? guess : "" };
  const input = h("input", { type: "text", class: "cp-input", role: "combobox", "aria-expanded": "false", "aria-autocomplete": "list", autocomplete: "off", spellcheck: "false", placeholder: t("searchCountry"), "aria-label": t("country") });
  const lead = h("span", { class: "cp-lead" });
  const list = h("ul", { class: "name-results cp-results", role: "listbox", hidden: true });
  let items = [], at = -1;
  const clear = clearBtn(() => { picker.value = ""; show(); input.focus(); });
  const show = () => { clear.hidden = !picker.value; input.value = picker.value ? nameOf(picker.value) : ""; lead.replaceChildren(picker.value ? flagImg(picker.value) : icon("globe")); };
  const mark = (i) => { items.forEach((li, k) => li.classList.toggle("on", k === i)); at = i; items[i]?.scrollIntoView({ block: "nearest" }); };
  const choose = (c) => { picker.value = c; close(); };
  const fill = (q = "") => {
    q = q.trim().toLocaleLowerCase(LOCALE);
    const hit = rows.filter(([c, n]) => !q || n.toLocaleLowerCase(LOCALE).includes(q) || c.toLowerCase() === q);
    items = hit.map(([c, n]) => h("li", { role: "option", class: "nr-item", "aria-selected": String(c === picker.value), onmousedown: (e) => { e.preventDefault(); choose(c); } },
      h("span", { class: "nr-pic cp-pic" }, flagImg(c)),
      h("span", { class: "nr-main" }, h("span", { class: "nr-title", translate: "no" }, n), h("span", { class: "nr-sub", translate: "no" }, c))));
    list.replaceChildren(...(items.length ? items : [h("li", { class: "nr-empty" }, t("noCountry"))]));
    mark(q ? 0 : Math.max(0, hit.findIndex(([c]) => c === picker.value)));
  };
  // the list opens where the window has room (under the field, or over it), never past the window's edge
  const fit = () => {
    const box = input.closest("dialog")?.getBoundingClientRect(), r = input.getBoundingClientRect();
    if (!box) return;
    const below = box.bottom - r.bottom - 20, above = r.top - box.top - 20;
    const up = below < 220 && above > below;
    list.classList.toggle("up", up);
    list.style.blockSize = `${Math.max(140, Math.min(316, up ? above : below))}px`;
  };
  const open = () => { if (!list.hidden) return; list.hidden = false; fit(); input.setAttribute("aria-expanded", "true"); input.select(); fill(); };
  const close = () => { list.hidden = true; input.setAttribute("aria-expanded", "false"); show(); };
  input.addEventListener("focus", open);
  input.addEventListener("click", open);
  input.addEventListener("input", () => { if (list.hidden) { list.hidden = false; fit(); } fill(input.value); });
  input.addEventListener("blur", () => setTimeout(close, 120));
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); open(); mark(Math.min(items.length - 1, at + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); mark(Math.max(0, at - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); if (!list.hidden && items[at]) items[at].dispatchEvent(new MouseEvent("mousedown")); }
    else if (e.key === "Escape" && !list.hidden) { e.preventDefault(); e.stopPropagation(); close(); }
  });
  show();
  picker.el = h("div", { class: "cp" }, lead, input, clear, list);
  return picker;
}
