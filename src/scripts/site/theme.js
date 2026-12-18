// Theme (as in solimbic): the switch saves the choice; the new theme opens as a circle growing from the top left corner
// over a still picture of the old one. Every switch, its word and the sun/moon mark follow. (The theme itself is set
// before the page paints, by the small script in Base.astro's head.)
import { root } from "./dom.js";

const isDark = () => root.dataset.theme === "dark";

export const syncTheme = () => {
  document.querySelectorAll(".theme-toggle").forEach((b) => b.setAttribute("aria-checked", String(isDark())));
  document.querySelectorAll(".tt-word").forEach((w) => { w.textContent = isDark() ? w.dataset.dark : w.dataset.light; });
  document.querySelectorAll(".pref-orb").forEach((o) => o.classList.toggle("moon", isDark()));
};

const setTheme = (dark) => {
  const theme = dark ? "dark" : "light";
  try { localStorage.setItem("wizy.theme", theme); } catch {}
  const paint = () => {
    root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#120d0e" : "#ffffff");
    syncTheme();
  };
  root.classList.add("theme-snap");
  const done = () => requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("theme-snap")));
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) { paint(); done(); return; }
  const vt = document.startViewTransition(paint);
  vt.ready.then(() => {
    const end = Math.hypot(innerWidth, innerHeight) * 1.25;
    root.animate({ clipPath: ["circle(0px at 0px 0px)", `circle(${end}px at 0px 0px)`] },
      { duration: 1000, easing: "cubic-bezier(.45,.05,.55,.95)", pseudoElement: "::view-transition-new(root)" });
  }).catch(() => {});
  vt.finished.finally(done);
};

syncTheme();
document.addEventListener("wizy:theme", syncTheme);
document.querySelectorAll(".theme-toggle").forEach((b) => b.addEventListener("click", () => setTheme(!isDark())));
