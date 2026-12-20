// Who is signed in on this browser (`me`, as the API's publicUser gives it) and which step of signing up or in it is at
// (`pending`). showMe() applies a new answer everywhere: the menu's account cards, the favourites and the watchlist
// (kept with the account), and the site language and currency the member uses.
import { chooseCurrency, currencyCode } from "../site/currency.js";
import { listGet, ready as savedReady, replaceList, savedHooks } from "../site/saved.js";
import { api } from "./api.js";
import { API, LANG, t } from "./words.js";

export const state = { me: null, pending: null };
export const signedIn = () => !!state.me;

/** The member's picture: a ready-made one (public/images/avatars), their photo (kept by the API), or the default. */
export function avatarSrc(u = state.me) {
  const a = u?.avatar || "";
  if (a.startsWith("preset:")) return `/images/avatars/${a.slice(7)}.svg`;
  if (a.startsWith("photo:")) return `${API}/avatar/${u.id}?v=${a.slice(6)}`;
  return "/images/avatar.png";
}
export const fullName = (u = state.me) => [u?.firstName, u?.lastName].filter(Boolean).join(" ");

/** The account cards in the menu (phones' sheet, wide screens' panel): the avatar, @username or "Sign in", a second line. */
function drawCards() {
  const u = state.me;
  for (const card of document.querySelectorAll(".menu-profile")) {
    card.querySelector(".mp-avatar").src = avatarSrc(u);
    card.querySelector(".mp-text b").textContent = u ? (u.username ? `@${u.username}` : u.email) : t("signIn");
    card.querySelector(".mp-text small").textContent = u ? fullName(u) || u.email : t("orCreate");
    card.querySelector(".mp-text").translate = !u;
  }
}

// Favourites and the watchlist go with the account. The first sign-in on a browser adds what it had saved to the account
// (nothing is lost); after that the account's lists are the ones shown, on every device. Signing out takes them off.
const MERGED = "wizy.saved.merged";
async function syncSaved(u) {
  await savedReady;
  let merged = "";
  try { merged = localStorage.getItem(MERGED) || ""; } catch { /* private window */ }
  try {
    const lists = merged === u.email
      ? await api("items")
      : await api("items/merge", { fav: listGet("fav").map((it) => it.id), watch: listGet("watch").map((it) => it.id) });
    replaceList("fav", lists.fav);
    replaceList("watch", lists.watch);
    try { localStorage.setItem(MERGED, u.email); } catch { /* private window */ }
  } catch { /* offline: this browser's lists stay as they are */ }
}
function forgetSaved() {
  replaceList("fav", []);
  replaceList("watch", []);
  try { localStorage.removeItem(MERGED); } catch { /* private window */ }
}

/** Applies who is signed in (a user, or null after signing out or deleting the account). */
export function showMe(user) {
  const was = state.me?.email ?? null;
  // answers that change one thing carry the member without the linked accounts: keep the ones known
  if (user && !user.links && state.me?.links && state.me.email === user.email) user = { ...user, links: state.me.links };
  state.me = user;
  if (user) state.pending = null;
  drawCards();
  savedHooks.change = user ? (kind, listingId, on) => api("items", { kind, listingId, on }).catch(() => {}) : null;
  if (user && user.email !== was) {
    syncSaved(user);
    // the language and currency go with the account: our emails speak the site's language; a new browser takes the
    // member's currency, and a member without one keeps this browser's
    if (user.lang !== LANG) api("account/lang", { lang: LANG }).then(() => { user.lang = LANG; }).catch(() => {});
    if (user.currency && user.currency !== currencyCode()) chooseCurrency(user.currency);
    else if (!user.currency && currencyCode() !== "USD") api("account/currency", { currency: currencyCode() }).catch(() => {});
  }
  if (!user && was) forgetSaved();
}

document.addEventListener("wizy:currency", () => {
  const u = state.me, code = currencyCode();
  if (u && u.currency !== code) api("account/currency", { currency: code }).then(() => { u.currency = code; }).catch(() => {});
});
