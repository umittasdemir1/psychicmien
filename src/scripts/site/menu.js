// Header menus (search, menu): one open at a time; close on outside click or Escape.
// The menu (as in solimbic). Phones: a full-screen sheet under the header (the page behind does not scroll); the
// language and currency cards at its foot each open their own page, with a way back. Wide screens: a settings panel
// whose Language and Currency fold open under their heads.
import { menu, root } from "./dom.js";
import { holder } from "./hold.js";
import { holdPage } from "./hold-page.js";
import { syncTheme } from "./theme.js";
import { drawSaved } from "./saved.js";

const menus = [...document.querySelectorAll("details.dropdown")];
menus.forEach((d) => d.addEventListener("toggle", () => {
  if (!d.open) return;
  menus.forEach((o) => { if (o !== d) o.open = false; });
  // Only with a mouse: on touch screens focusing the box popped the keyboard up before the box was tapped.
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) d.querySelector("input")?.focus();
}));
// Quick clicks on the header's buttons (opening and closing the menu) count as a double or triple click, and the
// browser then selected the nearest text, the hero's. In the header and its menus, a press after the first never starts
// a selection (the search box keeps double-click to select a word).
const header = document.querySelector(".site-header");
header.addEventListener("mousedown", (e) => {
  if (e.detail > 1 && !e.target.closest("input")) e.preventDefault();
});
// (a dialog opened from the menu, the saved lists, keeps the menu open under it; closing a corner card is not a click outside it)
document.addEventListener("click", (e) => { if (!e.target.closest?.("dialog, .cart-remind, .app-card")) menus.forEach((d) => { if (d.open && !d.contains(e.target)) d.open = false; }); });
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
  menus.forEach((d) => { if (d.open) { d.open = false; d.querySelector("summary").focus(); } });
});

const home = menu.querySelector(".menu-home"), prefs = menu.querySelector(".menu-prefs");
const pages = [...menu.querySelectorAll(".menu-page")];
const room = holder(home.querySelector(".menu-nav"), home); // only the list scrolls; language and currency stand still under it
const show = (name, focus = true) => {
  room.free();
  home.hidden = prefs.hidden = !!name;
  pages.forEach((p) => { p.hidden = p.dataset.page !== name; });
  if (focus) (name ? menu.querySelector(`[data-page="${name}"] .menu-back`) : menu.querySelector(`[data-open="${focus}"]`))?.focus({ focusVisible: false });
};
// Only the heads that fold something open (Theme, Language, Currency): the Favorites, Orders and Coupons rows share their
// look but open a dialog, and folding them hid the row after each one (the Watchlist and Theme vanished after the menu
// was closed).
const folds = [...menu.querySelectorAll(".pref-fold:not(.pref-saved)")];
const fold = (head, open) => { head.setAttribute("aria-expanded", String(open)); head.nextElementSibling.hidden = !open; };
// Phones: Readings, Astrology and Explore fold their links open under them.
const groups = [...menu.querySelectorAll(".menu-group > button")];
const group = (head, open) => { head.setAttribute("aria-expanded", String(open)); head.nextElementSibling.inert = !open; };
groups.forEach((g) => g.addEventListener("click", () => { room.hold(); group(g, g.getAttribute("aria-expanded") !== "true"); }));
// Wide screens: the twelve signs fold open in the header's Astrology list.
const signs = header.querySelector(".hp-more");
signs?.addEventListener("click", () => group(signs, signs.getAttribute("aria-expanded") !== "true"));
// Inter (the menu's font) is fetched once the page has loaded, so the menu opens in it without a swap.
const loadMenuFont = () => setTimeout(() => {
  const family = getComputedStyle(menu).fontFamily;
  ["400", "500", "600"].forEach((w) => document.fonts?.load(`${w} 16px ${family}`, root.lang === "ru" ? "Русский" : "Aa").catch(() => {}));
}, 300);
if (document.readyState === "complete") loadMenuFont(); else addEventListener("load", loadMenuFont, { once: true });
// The browser reports the menu opening a frame late: the sheet showed one frame at the wrong height and then jumped (a
// shake on phones). The button opens it itself, with the sheet's top set in the same frame.
const placeSheet = () => root.style.setProperty("--menu-top", `${Math.max(0, header.getBoundingClientRect().bottom)}px`);
const opened = () => {
  placeSheet();
  root.classList.add("menu-open");
};
menu.querySelector("summary").addEventListener("click", (e) => {
  e.preventDefault();
  if (menu.open) { menu.open = false; return; }
  opened();
  menu.open = true;
});
menu.addEventListener("toggle", () => {
  if (menu.open) opened();
  else { show(null, false); folds.forEach((f) => fold(f, false)); groups.forEach((g) => group(g, false)); root.classList.remove("menu-open"); }
});
// Phones: the page behind the open sheet never moves, wherever the finger is (the sheet, the bar, a card or button lying over
// it): moved, it took the header away and left a gap above the sheet. Should it move all the same (the phone turned, the bar
// changing its height), the sheet goes with the header.
const sheet = menu.querySelector(".menu-sheet");
holdPage(sheet);
document.addEventListener("touchmove", (e) => {
  if (menu.open && e.cancelable && e.touches.length === 1 && getComputedStyle(sheet).display !== "none" && !e.target.closest?.("dialog, .dream-panel, .menu-sheet")) e.preventDefault();
}, { passive: false });
["scroll", "resize"].forEach((k) => addEventListener(k, () => { if (menu.open) placeSheet(); }, { passive: true }));
// A page brought back from the browser's memory (Back, especially Safari on phones) comes back as it was left: the menu
// open, maybe on its language page. Start it fresh, closed and on its first page.
addEventListener("pageshow", (e) => {
  if (!e.persisted) return;
  menu.open = false;
  show(null, false);
  folds.forEach((f) => fold(f, false));
  groups.forEach((g) => group(g, false));
  root.classList.remove("menu-open", "theme-snap");
  syncTheme();
  drawSaved();
});
menu.querySelectorAll("[data-open]").forEach((b) => b.addEventListener("click", () => show(b.dataset.open)));
pages.forEach((p) => p.querySelector(".menu-back").addEventListener("click", () => show(null, p.dataset.page)));
folds.forEach((f) => f.addEventListener("click", () => fold(f, f.getAttribute("aria-expanded") !== "true")));
// A currency picked on the phone sheet's currency page goes back to the sheet (src/scripts/site/currency.js applies it).
menu.querySelectorAll(".menu-page [data-currency]").forEach((r) => r.addEventListener("click", () => show(null, "cur")));
