// The header's bell (NotesDialog.astro): how many notifications are unread, the list in a side panel, as the cart, and one
// of them whole in a window over it. A row slides aside on touch screens (the row is its own little scroller) and shows
// its two buttons under a mouse: mark as unread, delete.
// A member's come from the account with their other things (member.js, api/src/notes.ts) and so are the same on every
// device; a guest's are the ones this browser was sent, kept by the service worker (public/sw.js) for a month.
import { el } from "./dom.js";
import { member, memberReady, refresh, send } from "./member.js";
import { data, offFigures, openSaved, percentOff, ready } from "./saved.js";

const dialog = document.querySelector(".notes-drawer");
const list = dialog.querySelector(".notes-list");
const parts = dialog.querySelector(".notes-parts").content;
const one = document.querySelector(".note-dialog");
const bells = document.querySelectorAll("[data-notes-open]");
const lang = document.documentElement.lang;
const still = matchMedia("(prefers-reduced-motion: reduce)");
const SEEN = "wz-notes-seen", CACHE = "wz-notes", MONTH = 30 * 86400, WEEK = 7 * 86400;
const OFFERS = ["sale", "coupon"];
const nowS = () => Math.floor(Date.now() / 1000);

// ---------- the notifications ----------
let guest = { notes: [], seen: 0 };
let showing = 0; // while the panel is open: what was unread when it opened stays marked
const idOf = (n) => n.id ?? `${n.at} ${n.path} ${n.title}`;
const kept = async () => { try { return await (await (await caches.open(CACHE)).match("/notes")).json(); } catch { return []; /* nothing was sent here */ } };
async function readGuest() {
  let seen = 0;
  const notes = await kept();
  try { seen = Number(localStorage.getItem(SEEN)) || 0; } catch { /* storage off */ }
  // an offer may be over by now, which this browser is not told: a week, and a sale only while the site shows one
  guest = { seen, notes: notes.filter((n) => nowS() - n.at < (n.kind === "daily" ? 86400 : OFFERS.includes(n.kind) ? WEEK : MONTH) && (n.kind !== "sale" || dialog.dataset.sale)) };
}
const mine = () => (member.on ? { notes: member.notes ?? [], seen: member.seen ?? 0 } : guest);

/** Not read yet: marked so, or come since the bell was last opened and not read on the phone's own notification. */
const fresh = (n, seen) => !!n.unread || (n.at > seen && !n.read);

/** One notification "hidden" (deleted), "unread" or "read": here at once, then in the account or this browser. */
function mark(id, how) {
  const change = (notes) => (how === "hidden" ? notes.filter((n) => idOf(n) !== id) : notes.map((n) => (idOf(n) === id ? { ...n, unread: how === "unread" || undefined, read: how === "read" || undefined } : n)));
  if (member.on) {
    member.notes = change(member.notes ?? []);
    send("notes/mark", { id, mark: how }, "POST");
  } else {
    guest.notes = change(guest.notes);
    kept().then(async (notes) => (await caches.open(CACHE)).put("/notes", new Response(JSON.stringify(change(notes)), { headers: { "content-type": "application/json" } }))).catch(() => {});
  }
  draw();
}

function readAll() {
  const { notes, seen } = mine();
  if (!notes.some((n) => fresh(n, seen) && !n.unread)) return;
  if (member.on) { member.seen = nowS(); send("notes/seen", {}, "POST"); }
  else { guest.seen = nowS(); try { localStorage.setItem(SEEN, String(guest.seen)); } catch { /* storage off */ } }
}

// ---------- how one looks ----------
const ago = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
function when(at) {
  const s = Math.max(0, nowS() - at);
  return s < 60 ? ago.format(0, "second") : s < 3600 ? ago.format(-Math.floor(s / 60), "minute") : s < 86400 ? ago.format(-Math.floor(s / 3600), "hour") : ago.format(-Math.floor(s / 86400), "day");
}

/** The picture by what it is about: what an offer takes off, a reading's own picture, or that of the page it opens. */
function picture(n) {
  // written as in "My coupons", from the name of the phone's picture (p25-tr-s: 25%, d2-s: $2), in dollars as its words are
  const off = n.icon?.match(/\/off\/([pd])(\d+)/);
  if (off) return { how: "is-off", img: off[1] === "p" ? percentOff(Number(off[2])) : offFigures([{ type: "currency", value: "$" }, { type: "integer", value: off[2] }]) };
  const art = (name) => parts.querySelector(`[data-art="${name}"]`)?.cloneNode(true);
  if (["ready", "refund", "credit", "skipped"].includes(n.kind)) return { how: "is-spot", img: art(n.kind === "refund" ? "flowers" : "envelope") };
  const [page, sub = ""] = n.path.split(/[/?]/);
  if (page === "horoscope" && sub) return { how: "is-medal", img: art(`sign-${sub}`) ?? art("horoscope") };
  const reading = page === "readings" && data[sub.match(/\d+$/)?.[0]]?.img;
  if (reading) return { how: "is-photo", img: el("img", { src: reading, alt: "" }) };
  const name = { horoscope: "horoscope", "free-tarot": "tarot", "tarot-cards": "tarot", "dream-meanings": "dream", "coffee-reading": "coffee" }[page] ?? sub;
  return { how: "is-medal", img: (/^[a-z]+$/.test(name) && art(name)) || art("all") };
}
function fillPic(box, n) {
  const { how, img } = picture(n);
  box.className = `ntf-pic ${how}`;
  box.replaceChildren(img);
  return box;
}

const partOf = (name) => parts.querySelector(`[data-icon="${name}"]`).cloneNode(true);
const rows = new Map(); // by id: { li, update }
function row(id) {
  let n;
  const title = el("b", { dir: "auto" }), text = el("span", { class: "ntf-text", dir: "auto" }), time = el("small"), pic = el("span", { class: "ntf-pic" });
  const open = el("button", { type: "button", class: "ntf" }, pic, el("span", { class: "ntf-main" }, title, text, time));
  const flag = el("button", { type: "button", class: "ntf-act" }, partOf("unread"), partOf("read"));
  const bin = el("button", { type: "button", class: "ntf-act ntf-bin", "aria-label": list.dataset.delete, title: list.dataset.delete }, partOf("delete"));
  const li = el("li", { class: "ntf-row" }, open, el("span", { class: "ntf-acts" }, flag, bin));
  const back = () => li.scrollTo({ left: 0, behavior: still.matches ? "auto" : "smooth" });
  // one row at a time stands aside
  li.addEventListener("touchmove", () => { if (Math.abs(li.scrollLeft) > 40) try { localStorage.setItem(SLID, "1"); } catch { /* storage off */ } }, { passive: true });
  li.addEventListener("scroll", () => { if (Math.abs(li.scrollLeft) > 8) for (const r of rows.values()) if (r.li !== li && r.li.scrollLeft) r.back(); }, { passive: true });
  open.addEventListener("click", () => (Math.abs(li.scrollLeft) > 8 ? back() : show(n)));
  flag.addEventListener("click", () => { back(); mark(id, n.unread ? "read" : "unread"); });
  bin.addEventListener("click", () => { dialog.focus({ focusVisible: false }); mark(id, "hidden"); });
  return { li, back, update(next) {
    if (!n) fillPic(pic, next);
    n = next;
    title.textContent = n.title; text.textContent = n.body; time.textContent = when(n.at);
    li.classList.toggle("is-new", fresh(n, showing));
    flag.classList.toggle("is-unread", !!n.unread);
    const label = n.unread ? list.dataset.read : list.dataset.unread;
    flag.setAttribute("aria-label", label); flag.title = label;
  } };
}

// Touch screens: once the panel has come to rest, the top row leans aside and back, so the two buttons behind it are
// found; at every opening until this visitor has slid a row themselves.
const SLID = "wz-notes-slid";
const mouse = matchMedia("(hover: hover) and (pointer: fine)");
const slid = () => { try { return !!localStorage.getItem(SLID); } catch { return false; } };
let leaning = 0;
function lean() {
  clearTimeout(leaning);
  if (mouse.matches || still.matches || slid()) return;
  leaning = setTimeout(() => {
    const li = list.querySelector(".ntf-row");
    if (!dialog.open || one.open || !li || li.scrollLeft) return;
    const to = `${document.dir === "rtl" ? 72 : -72}px 0`;
    for (const part of li.children) part.animate([{ translate: "0 0", easing: "ease-in-out" }, { translate: to, offset: 0.4, easing: "linear" }, { translate: to, offset: 0.6, easing: "ease-in-out" }, { translate: "0 0" }], 1500);
  }, 650);
}

/** A row leaves softly: it fades and the ones under it move up. */
function drop(li) {
  li.inert = true;
  const gone = () => { li.remove(); if (dialog.open) drawEmpty(); };
  if (still.matches || !dialog.open) return gone();
  li.animate([{ blockSize: `${li.offsetHeight}px`, opacity: 1 }, { opacity: 0, offset: 0.5 }, { blockSize: "0px", opacity: 0 }], { duration: 280, easing: "ease" }).finished.then(gone, gone);
}
function drawEmpty() {
  const none = !rows.size && !list.querySelector(".ntf-row");
  const word = list.querySelector(".saved-empty");
  if (none && !word) list.append(el("li", { class: "saved-empty" }, list.dataset.empty));
  else if (!none) word?.remove();
}

function draw() {
  const { notes, seen } = mine();
  const n = notes.filter((x) => fresh(x, seen)).length;
  bells.forEach((b) => {
    const c = b.querySelector(".cart-count");
    c.textContent = n > 9 ? "9+" : String(n);
    c.hidden = !n;
    b.setAttribute("aria-label", n ? `${b.dataset.label} (${n})` : b.dataset.label);
  });
  if (!dialog.open) return;
  const ids = new Set(notes.map(idOf));
  for (const [id, r] of rows) if (!ids.has(id)) { rows.delete(id); drop(r.li); }
  let before = null;
  for (const x of notes) {
    const id = idOf(x);
    let r = rows.get(id);
    if (!r) {
      rows.set(id, r = row(id));
      if (before) before.after(r.li); else list.prepend(r.li);
    }
    r.update(x);
    before = r.li;
  }
  drawEmpty();
}

// ---------- one of them, whole ----------
const go = one.querySelector(".note-go");
let shown = null;
function show(n) {
  shown = n;
  fillPic(one.querySelector(".ntf-pic"), n);
  one.querySelector("h2").textContent = n.title;
  one.querySelector(".note-body").textContent = n.body;
  one.querySelector(".note-when").textContent = when(n.at);
  go.href = n.path === "coupons" ? "#" : `/${lang}/${n.path}`;
  one.showModal();
  one.focus({ focusVisible: false });
  if (n.unread) mark(idOf(n), "read");
}
go.addEventListener("click", (e) => {
  one.close();
  dialog.close();
  if (shown.path === "coupons") { e.preventDefault(); openSaved("coupons"); }
});
one.querySelector("[data-note-close]").addEventListener("click", () => one.close());
one.addEventListener("click", (e) => {
  const r = one.getBoundingClientRect();
  if (e.target === one && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) one.close();
});

bells.forEach((b) => b.addEventListener("click", async () => {
  await Promise.all([memberReady, ready]); // the readings' own pictures come with `ready`
  showing = mine().seen;
  rows.clear();
  list.replaceChildren();
  if (!dialog.open) dialog.showModal();
  dialog.focus({ focusVisible: false });
  readAll();
  draw();
  lean();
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
