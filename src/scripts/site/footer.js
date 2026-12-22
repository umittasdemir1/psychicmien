// The footer's lists on phones: each heading folds its links open and shut (free-tarot.css). On wider screens they are
// always open, and the headings are only headings.
const heads = [...document.querySelectorAll(".footer-head button")];
const phone = matchMedia("(max-width: 720px)");
const sync = () => heads.forEach((b) => { b.disabled = !phone.matches; });
phone.addEventListener("change", sync);
sync();
heads.forEach((b) => b.addEventListener("click", () => b.setAttribute("aria-expanded", String(b.getAttribute("aria-expanded") !== "true"))));
