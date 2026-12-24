// The header's bell (NotesDialog.astro): how many notifications are unread, and the list in a side panel, as the cart.
// A member's come from the account with their other things (member.js, api/src/notes.ts) and so are the same on every
// device; a guest's are the ones this browser was sent, kept by the service worker (public/sw.js) for a month.
import { el } from "./dom.js";
import { member, memberReady, refresh, send } from "./member.js";
import { openSaved } from "./saved.js";

const dialog = document.querySelector(".notes-drawer");
const list = dialog.querySelector(".notes-list");
const bells = document.querySelectorAll("[data-notes-open]");
const lang = document.documentElement.lang;
const SEEN = "wz-notes-seen", CACHE = "wz-notes", MONTH = 30 * 86400, WEEK = 7 * 86400;
const OFFERS = ["sale", "coupon"];
const nowS = () => Math.floor(Date.now() / 1000);

let guest = { notes: [], seen: 0 };
let showing = 0; // while the panel is open: what was unread when it opened stays marked
async function readGuest() {
  let notes = [], seen = 0;
  try { notes = await (await (await caches.open(CACHE)).match("/notes")).json(); } catch { /* nothing was sent here */ }
  try { seen = Number(localStorage.getItem(SEEN)) || 0; } catch { /* storage off */ }
  // an offer may be over by now, which this browser is not told: a week, and a sale only while the site shows one
  guest = { seen, notes: notes.filter((n) => nowS() - n.at < (OFFERS.includes(n.kind) ? WEEK : MONTH) && (n.kind !== "sale" || dialog.dataset.sale)) };
}
const mine = () => (member.on ? { notes: member.notes ?? [], seen: member.seen ?? 0 } : guest);

const ago = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
function when(at) {
  const s = Math.max(0, nowS() - at);
  return s < 60 ? ago.format(0, "second") : s < 3600 ? ago.format(-Math.floor(s / 60), "minute") : s < 86400 ? ago.format(-Math.floor(s / 3600), "hour") : ago.format(-Math.floor(s / 86400), "day");
}

function row(n) {
  const icons = dialog.querySelector(".notes-icons").content;
  const pic = n.icon ? el("img", { src: n.icon, alt: "", width: "44", height: "44" })
    : (icons.querySelector(`[data-icon="${n.kind}"]`) ?? icons.querySelector('[data-icon="news"]')).cloneNode(true);
  const inside = [
    el("span", { class: "ntf-pic" }, pic),
    el("span", { class: "ntf-main" }, el("b", { dir: "auto" }, n.title), el("span", { dir: "auto" }, n.body), el("small", {}, when(n.at))),
  ];
  const fresh = n.at > showing;
  const coupons = n.path === "coupons";
  const a = coupons ? el("button", { type: "button", class: "ntf" }, ...inside) : el("a", { class: "ntf", href: `/${lang}/${n.path}` }, ...inside);
  if (coupons) a.addEventListener("click", () => { dialog.close(); openSaved("coupons"); });
  return el("li", fresh ? { class: "is-new" } : {}, a);
}

function draw() {
  const { notes, seen } = mine();
  const n = notes.filter((x) => x.at > seen).length;
  bells.forEach((b) => {
    const c = b.querySelector(".cart-count");
    c.textContent = n > 9 ? "9+" : String(n);
    c.hidden = !n;
    b.setAttribute("aria-label", n ? `${b.dataset.label} (${n})` : b.dataset.label);
  });
  if (dialog.open) list.replaceChildren(...(notes.length ? notes.map(row) : [el("li", { class: "saved-empty" }, list.dataset.empty)]));
}

function read() {
  const { notes, seen } = mine();
  if (!notes.some((n) => n.at > seen)) return;
  if (member.on) { member.seen = nowS(); send("notes/seen", {}, "POST"); }
  else { guest.seen = nowS(); try { localStorage.setItem(SEEN, String(guest.seen)); } catch { /* storage off */ } }
}

bells.forEach((b) => b.addEventListener("click", async () => {
  await memberReady;
  showing = mine().seen;
  if (!dialog.open) dialog.showModal();
  dialog.focus({ focusVisible: false });
  read();
  draw();
}));
dialog.querySelector(".drawer-x").addEventListener("click", () => dialog.close());
dialog.querySelector("[data-push-open]").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (e) => {
  const r = dialog.getBoundingClientRect();
  if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right)) dialog.close();
});

// one arrives while the page is open
navigator.serviceWorker?.addEventListener("message", (e) => {
  if (e.data?.note) (member.on ? refresh() : readGuest()).then(draw);
});
document.addEventListener("wizy:member", draw);
memberReady.then(readGuest).then(draw);
