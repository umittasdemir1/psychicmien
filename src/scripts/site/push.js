// Notifications on this device (Web Push): one switch for each kind (PushDialog.astro's .push-box). The first one turned on
// asks the browser's own question and makes this device known; the last one turned off takes it away again. The API keeps
// the choices (api/src/push.ts); this browser remembers what it last sent, so the API is asked again only when something
// changed: the language, a new address from the browser, signing in or out (news of a member's orders must not reach
// whoever comes after them). A member's switches stand in their account's Contact preferences, a guest's in the window.
import { memberPush } from "./account.js";
import { menu } from "./dom.js";

const dialog = document.querySelector(".push-dialog");
export const pushBox = dialog.querySelector(".push-box");
const KEY = "wz-push", KINDS = ["sales", "coupons", "news", "orders"];
/** What this browser last sent, or null; until 2026-12-24 one `offers` stood for the first three. */
const read = () => {
  try { const v = JSON.parse(localStorage.getItem(KEY)); return v && !("sales" in v) ? { ...v, sales: v.offers, coupons: v.offers, news: v.offers, orders: true } : v; } catch { return null; }
};
/** The offers to turn a kind on (data-push-for) go once it is on here. */
const offers = () => { const was = read(); document.querySelectorAll("[data-push-for]").forEach((b) => { b.hidden = !!(b.dataset.pushFor === "daily" ? was?.sign : was?.[b.dataset.pushFor]); }); };
const keep = (v) => { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch { /* storage off */ } offers(); };
offers();
const signedIn = () => /(?:^|;\s*)wz_in=1/.test(document.cookie);
const { api, key, lang } = pushBox.dataset;
const can = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const field = pushBox.elements, msg = pushBox.querySelector(".push-msg"), signRow = pushBox.querySelector(".push-sign");
const say = (text = "") => { msg.textContent = text; };
let memberSign = null;
let chosen = "aries"; // the sign among the twelve buttons
const signs = [...pushBox.querySelectorAll("[data-sign]")];
const pick = (sign) => { chosen = sign; signs.forEach((b) => { const on = b.dataset.sign === sign; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); }); };

async function ask(path, body) {
  const r = await fetch(`${api}/push/${path}`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}
const current = async () => (can ? (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription() ?? null : null);
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function save(sub, want) {
  const was = read();
  const now = { ...Object.fromEntries(KINDS.map((k) => [k, !!want[k]])), sign: want.sign, lang, in: signedIn(), endpoint: sub.endpoint };
  const { endpoint, in: _, ...sent } = now;
  await ask("subscribe", { ...sent, sub: sub.toJSON(), tz: Intl.DateTimeFormat().resolvedOptions().timeZone, old: was?.endpoint });
  keep(now);
}
async function stop(sub) {
  if (sub) { await ask("unsubscribe", { endpoint: sub.endpoint }); await sub.unsubscribe(); }
  keep(null);
}

function draw(want, sign) {
  for (const k of KINDS) field[k].checked = !!want?.[k];
  field.daily.checked = !!want?.sign;
  pick(sign || want?.sign || memberSign || "aries");
  signRow.inert = !field.daily.checked;
}
const locked = (on) => { for (const f of field) f.disabled = on; };

/** The switches as this device stands now. `sign`: the sign whose page asked, taken when the daily horoscope is on. */
export async function pushRefresh(sign) {
  pushBox.querySelector(".push-orders").hidden = !signedIn();
  const was = read();
  draw(was, sign);
  const sub = await current().catch(() => null);
  const blocked = can && Notification.permission === "denied";
  const on = !!sub && !!was && !blocked;
  if (!on) draw(null, sign);
  locked(!can || blocked);
  say(!can ? (apple ? pushBox.dataset.ios : pushBox.dataset.none) : blocked ? pushBox.dataset.blocked : "");
  if (on && sign && was.sign && was.sign !== sign) change();
}
/** The box back in its own window (it stands in the account's while that is open). */
export const pushHome = () => dialog.append(pushBox);

// Each choice is saved at once, one after the other.
let line = Promise.resolve();
function change() {
  signRow.inert = !field.daily.checked;
  const want = { ...Object.fromEntries(KINDS.map((k) => [k, field[k].checked])), sign: field.daily.checked ? chosen : null };
  line = line.then(() => apply(want));
}
async function apply(want) {
  say();
  try {
    const any = want.sign || KINDS.some((k) => want[k]);
    let sub = await current();
    if (!any) return await stop(sub);
    if (!sub || Notification.permission !== "granted") {
      if ((await Notification.requestPermission()) !== "granted") return await pushRefresh();
      await navigator.serviceWorker.register("/sw.js");
      const reg = await navigator.serviceWorker.ready;
      sub = await reg.pushManager.getSubscription() ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
    }
    await save(sub, want);
  } catch {
    draw(read());
    say(pushBox.dataset.error);
  }
}
pushBox.addEventListener("change", change);
signs.forEach((b) => b.addEventListener("click", () => { if (b.dataset.sign !== chosen) { pick(b.dataset.sign); change(); } }));
// the sign folds open under the last switch: a window with no room left for it scrolls down to it
signRow.addEventListener("transitionend", (e) => { if (e.target === signRow && e.propertyName === "grid-template-rows" && !signRow.inert) signRow.scrollIntoView({ block: "nearest", behavior: "smooth" }); });
pushBox.addEventListener("submit", (e) => e.preventDefault());

async function open(sign) {
  if (menu?.open) menu.open = false;
  if (await memberPush(sign)) return;
  pushHome();
  await pushRefresh(sign);
  if (!dialog.open) dialog.showModal();
}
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
