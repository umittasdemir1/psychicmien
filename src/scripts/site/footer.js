// The footer's lists on phones: each heading folds its links open and shut (free-tarot.css). On wider screens they are
// always open, and the headings are only headings.
import { holder } from "./hold.js";

const heads = [...document.querySelectorAll(".footer-head button")];
const phone = matchMedia("(max-width: 720px)");
const grid = holder(document.querySelector(".footer-grid"));
const sync = () => { heads.forEach((b) => { b.disabled = !phone.matches; }); grid.free(); };
phone.addEventListener("change", sync);
sync();
heads.forEach((b) => b.addEventListener("click", () => {
  grid.hold(); // the heading stays under the finger as its list closes
  b.setAttribute("aria-expanded", String(b.getAttribute("aria-expanded") !== "true"));
}));
