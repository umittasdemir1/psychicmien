// Zodiac compatibility: two signs chosen, the button opens the pair's own page (its address has the earlier sign first).
const form = document.querySelector("[data-match]");
const order = [...form.elements.a].map((r) => r.value), button = form.querySelector("[type=submit]");
const ready = () => { button.disabled = !(form.elements.a.value && form.elements.b.value); };
form.addEventListener("change", ready);
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const pair = [form.elements.a.value, form.elements.b.value].sort((x, y) => order.indexOf(x) - order.indexOf(y));
  if (pair.every(Boolean)) location.href = `${form.dataset.match}${pair.join("-")}/`;
});
ready(); // a browser going back keeps what was chosen
addEventListener("pageshow", ready);
