// One sign's part shown at a time (SignPick.astro): the one in the address (#leo), else the first.
const row = document.querySelector("[data-sign-pick]");
const links = [...row.querySelectorAll("a")], parts = [...document.querySelectorAll("[data-sign-part]")];

export function showSign(sign) {
  for (const a of links) { if (a.hash === `#${sign}`) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); }
  for (const p of parts) p.hidden = p.id !== sign;
}
const asked = () => parts.find((p) => `#${p.id}` === location.hash)?.id;

row.addEventListener("click", (e) => {
  const a = e.target.closest("a");
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  history.replaceState(history.state, "", a.hash);
  showSign(a.hash.slice(1));
});
addEventListener("hashchange", () => { if (asked()) showSign(asked()); });
showSign(asked() ?? parts[0]?.id);
