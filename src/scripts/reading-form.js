// The reading form (src/components/ReadingForm.astro): character counters, and the answers kept in this tab while the
// buyer goes from a reading's page to its checkout page (sessionStorage: nothing leaves the browser until payment).

const KEY = (id) => `wizy-order-${id}`;

/** Live "12/256" counters under each field. */
export function counters(form) {
  form.querySelectorAll("textarea").forEach((ta) => {
    const out = ta.closest("label")?.querySelector("[data-count]");
    const update = () => out && (out.textContent = String(ta.value.length));
    ta.addEventListener("input", update);
    update();
  });
}

/** The answers as a plain object, trimmed. */
export const answersOf = (form) =>
  Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()]));

/** Checks the required fields; marks and focuses the first empty one. */
export function valid(form) {
  let first = null;
  form.querySelectorAll("textarea[required]").forEach((ta) => {
    const empty = !ta.value.trim();
    ta.setAttribute("aria-invalid", String(empty));
    if (empty && !first) first = ta;
  });
  first?.focus();
  return !first;
}

export const saveAnswers = (id, answers) => {
  try {
    sessionStorage.setItem(KEY(id), JSON.stringify(answers));
  } catch {}
};

export const loadAnswers = (id) => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY(id)) ?? "null");
  } catch {
    return null;
  }
};

/** Puts saved answers back into the form's fields. */
export function fill(form, answers) {
  for (const [k, v] of Object.entries(answers ?? {})) {
    const ta = form.elements.namedItem(k);
    if (ta && "value" in ta) ta.value = v;
  }
  form.querySelectorAll("textarea").forEach((ta) => ta.dispatchEvent(new Event("input")));
}

// On a reading's page: "Buy" checks the form, keeps the answers and opens the checkout page.
const productForm = document.getElementById("product-form");
if (productForm) {
  const id = productForm.dataset.id;
  counters(productForm);
  fill(productForm, loadAnswers(id));
  productForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!valid(productForm)) return;
    saveAnswers(id, answersOf(productForm));
    location.href = productForm.dataset.checkout;
  });
}
