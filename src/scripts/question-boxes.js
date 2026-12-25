// The numbered question boxes (#28), in the reading's form and in the cart: only the first is open, "Add a question"
// opens the next one until the quantity's questions are used. All boxes share one room (roomFor), counted under them.
// Look: src/styles/questions.css.
import { joinQuestions, questionsFor, roomFor, splitQuestions } from "./questions.js";
import { el } from "./site/dom.js";

const still = matchMedia("(prefers-reduced-motion: reduce)");
const EASE = "cubic-bezier(0.3, 0, 0.2, 1)";
/** Opens or closes a box, height and look in one even move. A closed one stays closed (`fill`) until it is taken out. */
function fold(box, open) {
  if (still.matches) return Promise.resolve();
  const whole = { blockSize: `${box.getBoundingClientRect().height}px`, opacity: 1 };
  const shut = { blockSize: "0px", opacity: 0 };
  box.style.overflow = "clip";
  return box.animate(open ? [shut, whole] : [whole, shut], { duration: 300, easing: EASE, fill: open ? "none" : "forwards" })
    .finished.then(() => { if (open) box.style.overflow = ""; }, () => {});
}

/**
 * Fills `host` with the boxes. `words`: item ("Question {n}"), add, left ("({n} left)"), over, remove. `icons`: a
 * function giving the plus and the cross. `onInput` runs at every change of the text.
 */
export function questionBoxes(host, { qty = 1, text = "", words, icons, describedby, onInput }) {
  let max = questionsFor(qty);
  let room = roomFor(qty);
  const list = el("ol", { class: "q-list" });
  const left = el("span", { class: "q-left" });
  const add = el("button", { type: "button", class: "q-add" }, icons.plus(), el("span", {}, words.add), left);
  const count = el("span", { class: "reading-field-count", "aria-hidden": "true" });
  const over = el("p", { class: "q-over", role: "status" });
  host.replaceChildren(list, over, el("div", { class: "q-foot" }, add, count));

  const boxes = () => [...list.children].filter((b) => !b.dataset.going);
  const areas = () => boxes().map((b) => b.querySelector("textarea"));
  const value = () => joinQuestions(areas().map((t) => t.value));
  const isOver = () => areas().filter((t) => t.value.trim()).length > max;

  function refresh() {
    const all = areas();
    // "1. " and the line break of each count too, so what is sent always fits
    const used = all.reduce((s, t) => s + t.value.length, 0) + (all.length > 1 ? 4 * all.length : 0);
    boxes().forEach((b, i) => {
      const name = words.item.replace("{n}", String(i + 1));
      b.querySelector(".q-name").textContent = name;
      const t = b.querySelector("textarea");
      t.setAttribute("aria-label", name);
      t.maxLength = Math.max(t.value.length, t.value.length + room - used);
      const x = b.querySelector(".q-x");
      x.hidden = all.length === 1;
      x.setAttribute("aria-label", `${words.remove}: ${name}`);
      x.title = words.remove;
    });
    count.textContent = `${all.reduce((s, t) => s + t.value.length, 0)}/${room}`;
    // the last few characters are not worth another box
    add.hidden = all.length >= max || room - used < 24;
    left.textContent = words.left.replace("{n}", String(max - all.length));
    over.hidden = all.length <= max;
    over.textContent = words.over.replace("{n}", String(max));
  }
  const changed = () => { refresh(); onInput?.(value()); };

  function open(v = "") {
    const t = el("textarea", { rows: "2", dir: "auto", autocomplete: "off", ...(describedby ? { "aria-describedby": describedby } : {}) });
    t.value = v;
    t.addEventListener("input", () => { t.removeAttribute("aria-invalid"); changed(); });
    const x = el("button", { type: "button", class: "q-x" }, icons.cross());
    const box = el("li", { class: "q-box" }, el("div", { class: "q-head" }, el("span", { class: "q-name", "aria-hidden": "true" }), x), t);
    x.addEventListener("click", () => {
      const at = boxes().indexOf(box);
      box.dataset.going = "1";
      changed();
      areas()[Math.max(0, at - 1)]?.focus({ preventScroll: true });
      host.dispatchEvent(new Event("change", { bubbles: true }));
      fold(box, false).then(() => box.remove());
    });
    list.append(box);
    return box;
  }

  function set(v) {
    list.replaceChildren();
    splitQuestions(v).forEach(open);
    changed();
  }

  add.addEventListener("click", () => {
    const box = open();
    refresh();
    box.querySelector("textarea").focus({ preventScroll: true });
    fold(box, true).then(() => box.scrollIntoView({ block: "nearest", behavior: still.matches ? "auto" : "smooth" }));
  });

  set(text);
  return {
    value,
    set,
    isOver,
    first: () => areas()[0],
    setQty(n) {
      max = questionsFor(n);
      room = roomFor(n);
      // empty boxes the new quantity has no place for go
      for (const b of boxes().reverse()) if (boxes().length > max && !b.querySelector("textarea").value.trim()) b.remove();
      refresh();
    },
  };
}
