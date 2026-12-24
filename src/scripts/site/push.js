// Notifications on this device (Web Push): the window that turns them on, changes and stops them (PushDialog.astro).
// The browser's own question comes only after a tap on "Turn on". The API keeps the choices (api/src/push.ts); this
// browser remembers what it last sent, so the API is asked again only when something changed: the language, a new
// address from the browser, signing in or out (news of a member's orders must not reach whoever comes after them).
import { menu } from "./dom.js";

const dialog = document.querySelector(".push-dialog");
const KEY = "wz-push";
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
const keep = (v) => { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch { /* storage off */ } };
const signedIn = () => /(?:^|;\s*)wz_in=1/.test(document.cookie);
const { api, key, lang } = dialog.dataset;
const can = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const form = dialog.querySelector("form"), msg = dialog.querySelector(".push-msg");
const go = form.querySelector("[type=submit]"), stop = form.querySelector(".push-stop"), signRow = form.querySelector(".push-sign");
const say = (text = "") => { msg.textContent = text; };
let memberSign = null;

async function ask(path, body) {
  const r = await fetch(`${api}/push/${path}`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}
const current = async () => (can ? (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription() ?? null : null);
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function save(sub, want) {
  const was = read();
  const now = { offers: want.offers, sign: want.sign, lang, in: signedIn(), endpoint: sub.endpoint };
  await ask("subscribe", { sub: sub.toJSON(), lang, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, offers: now.offers, sign: now.sign, old: was?.endpoint });
  keep(now);
}
const wanted = () => ({ offers: form.offers.checked, sign: form.daily.checked ? form.sign.value : null });

function draw(on) {
  signRow.hidden = !form.daily.checked;
  go.hidden = on;
  stop.hidden = !on;
}
async function open(sign) {
  if (menu?.open) menu.open = false;
  const was = read();
  const sub = await current().catch(() => null);
  const on = !!sub && !!was && Notification.permission === "granted";
  form.offers.checked = was?.offers ?? true;
  form.daily.checked = !!(sign || was?.sign);
  form.sign.value = sign || was?.sign || memberSign || "aries";
  const blocked = can && Notification.permission === "denied";
  form.hidden = !can || blocked;
  say(!can ? (apple ? dialog.dataset.ios : dialog.dataset.none) : blocked ? dialog.dataset.blocked : "");
  draw(on);
  if (!dialog.open) dialog.showModal();
  if (on && sign && sign !== was.sign) change();
}

// already on: each choice is saved at once
async function change() {
  draw(!stop.hidden);
  if (stop.hidden) return;
  try {
    const sub = await current();
    if (!sub) throw new Error("no subscription");
    await save(sub, wanted());
    say(dialog.dataset.saved);
  } catch { say(dialog.dataset.error); }
}
form.addEventListener("change", change);

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!stop.hidden) return;
  go.disabled = true;
  say();
  try {
    if ((await Notification.requestPermission()) !== "granted") {
      if (Notification.permission === "denied") { form.hidden = true; say(dialog.dataset.blocked); }
      return;
    }
    await navigator.serviceWorker.register("/sw.js");
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription() ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
    await save(sub, wanted());
    draw(true);
    say(dialog.dataset.saved);
  } catch { say(dialog.dataset.error); }
  finally { go.disabled = false; }
});

stop.addEventListener("click", async () => {
  stop.disabled = true;
  try {
    const sub = await current();
    if (sub) { await ask("unsubscribe", { endpoint: sub.endpoint }); await sub.unsubscribe(); }
    keep(null);
    dialog.close();
  } catch { say(dialog.dataset.error); }
  finally { stop.disabled = false; }
});

document.querySelectorAll("[data-push-open]").forEach((b) => b.addEventListener("click", () => open(b.dataset.pushSign)));
dialog.querySelector("[data-push-close]").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });

let syncing = false;
async function sync() {
  const was = read();
  if (!was || !can || syncing) return;
  syncing = true;
  try {
    const sub = await current();
    if (!sub || Notification.permission !== "granted") { await ask("unsubscribe", { endpoint: was.endpoint }); keep(null); }
    else if (was.lang !== lang || was.in !== signedIn() || was.endpoint !== sub.endpoint) await save(sub, was);
  } catch { /* offline: next page */ }
  finally { syncing = false; }
}
sync();
document.addEventListener("wizy:news", ({ detail: user }) => { memberSign = user?.sign ?? null; sync(); });
