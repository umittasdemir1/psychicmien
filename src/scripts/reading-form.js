// The reading form on a reading's page (src/components/ReadingForm.astro): character counters, the quantity box, and
// "Add to cart": it checks the required fields, puts the reading with its answers in the cart (site/cart.js), opens
// the cart and empties the form for the next one. Nothing leaves the browser until payment.
import { questionBoxes } from "./question-boxes.js";
import { BLIND, questionsFor, roomFor } from "./questions.js";
import { cartAdd, openCart } from "./site/cart.js";

/** Live "12/256" counters under each field. */
function counters(form) {
  form.querySelectorAll("label textarea").forEach((ta) => {
    const out = ta.closest("label")?.querySelector("[data-count]");
    const update = () => out && (out.textContent = String(ta.value.length));
    ta.addEventListener("input", update);
    update();
  });
}

let boxes = null; // the numbered question boxes, when the form asks so

/** Draws them; what is written goes into the hidden "questions" field, sent as one text. */
function numbered(form) {
  const host = form.querySelector("[data-questions]");
  if (!host) return;
  const icons = form.querySelector("template[data-icons]").content.children;
  boxes = questionBoxes(host, {
    words: host.dataset,
    icons: { plus: () => icons[0].cloneNode(true), cross: () => icons[1].cloneNode(true) },
    describedby: `${form.id}-questions-hint`,
    onInput: (text) => { form.elements.namedItem("questions").value = text; },
  });
  form.addEventListener("reset", () => boxes.set(""));
}

/** The questions field follows the quantity: how many may be asked, the room for them, its height. What was already
 * written is never cut. */
function questions(form, qty) {
  const hint = form.querySelector("[data-hint]");
  if (!hint) return;
  hint.textContent = hint.dataset.hint.replace("{n}", String(questionsFor(qty)));
  if (boxes) return boxes.setQty(qty);
  const ta = form.elements.namedItem("questions");
  const field = ta.closest("label");
  ta.maxLength = roomFor(qty);
  ta.style.minBlockSize = qty > 1 ? `${4 + 3 * qty}lh` : "";
  field.querySelector("[data-max]").textContent = String(roomFor(qty));
}

/** The quantity box (− n +), if the form has one: kept a whole number from 1 to its max. */
function quantity(form) {
  const input = form.elements.namedItem("quantity");
  if (!(input instanceof HTMLInputElement)) return;
  const max = Number(input.max) || 1;
  const [down, up] = [...form.querySelectorAll("[data-qty]")];
  const set = (n) => {
    const v = Math.min(max, Math.max(1, Math.round(Number(n)) || 1));
    input.value = String(v);
    down.disabled = v <= 1;
    up.disabled = v >= max;
    questions(form, v);
  };
  form.querySelectorAll("[data-qty]").forEach((b) => b.addEventListener("click", () => set(Number(input.value) + Number(b.dataset.qty))));
  input.addEventListener("change", () => set(input.value));
  form.addEventListener("reset", () => setTimeout(() => set(1)));
  set(input.value);
}

/** The answers as a plain object, trimmed, the empty ones left out (the quantity is not an answer). */
const answersOf = (form) => ({
  // questions that may be left empty, and were: an open reading
  ...(form.querySelector("[data-questions][data-optional]") ? { questions: BLIND } : {}),
  ...Object.fromEntries([...new FormData(form)].filter(([k, v]) => k !== "quantity" && String(v).trim()).map(([k, v]) => [k, String(v).trim()])),
});

/** Checks the required fields; marks and focuses the first empty one. */
function valid(form) {
  let first = null;
  form.querySelectorAll("textarea[required]").forEach((ta) => {
    const empty = !ta.value.trim();
    ta.setAttribute("aria-invalid", String(empty));
    if (empty && !first) first = ta;
  });
  const asked = boxes?.value() || form.querySelector("[data-questions][data-optional]");
  if (boxes && (!asked || boxes.isOver())) {
    const box = boxes.first();
    if (!asked) box.setAttribute("aria-invalid", "true");
    if (!first || box.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING) first = box;
  }
  // A closed fold hides the fields: open it so the empty one can be seen and typed in.
  const fold = first?.closest("details");
  if (fold) fold.open = true;
  first?.focus();
  return !first;
}

const form = document.getElementById("product-form");
if (form) {
  counters(form);
  numbered(form);
  quantity(form);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!valid(form)) return;
    const qty = Number(form.elements.namedItem("quantity")?.value) || 1;
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true; // on a slow connection the cart may still be loading
    const added = await cartAdd(Number(form.dataset.id), qty, answersOf(form)).finally(() => { submit.disabled = false; });
    if (added) {
      // The fields fold away for the next reading; the page is scrolled back by as much, so the button stays where it
      // was pressed instead of the page jumping down to the reviews.
      const before = submit.getBoundingClientRect().top;
      form.reset();
      form.querySelectorAll("label textarea").forEach((ta) => ta.dispatchEvent(new Event("input")));
      const fold = form.querySelector("details");
      fold?.classList.add("fold-now"); // at once, not softly, so the scroll below is right
      fold?.removeAttribute("open");
      scrollBy({ top: submit.getBoundingClientRect().top - before, behavior: "instant" });
      requestAnimationFrame(() => requestAnimationFrame(() => fold?.classList.remove("fold-now")));
    }
    openCart(!added);
  });
}
