// Who is signed in on this browser (`me`, as the API's publicUser gives it) and which step of signing up or in it is at
// (`pending`). showMe() applies a new answer everywhere: the menu's account cards, the member's own things (lists, cart,
// orders, coupons: only in the account, site/member.js), and the site language and currency the member uses.
import { chooseCurrency, currencyCode } from "../site/currency.js";
import { rememberLang, savedLang } from "../site/lang.js";
import { forgetGuestCart, guestCart } from "../site/cart.js";
import { connect, fill, leave, member, memberSettled } from "../site/member.js";
import { forgetGuestLists, guestLists, oldCopyOf, ready as savedReady } from "../site/saved.js";
import { api } from "./api.js";
import { API, t } from "./words.js";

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

// A member's lists, cart, orders and coupons come from the account. At sign-in, what this browser held as a guest
// (lists, cart) is added to the account (nothing is lost) and leaves the browser. A copy of the lists an older version
// of the site kept for a member is added too when it is theirs, and dropped when it is another member's.
async function syncStore(u) {
  await savedReady;
  const owner = oldCopyOf();
  if (owner && owner !== u.email) forgetGuestLists();
  const lists = guestLists(), cart = guestCart();
  const moving = lists.fav.length + lists.watch.length + cart.length > 0;
  try {
    fill(moving ? await api("store/merge", { ...lists, cart }) : await api("store"));
    if (moving || owner) { forgetGuestLists(); forgetGuestCart(); }
  } catch {
    memberSettled(); // offline: the page carries on, empty, until the next visit
  }
}

/** Applies who is signed in (a user, or null after signing out or deleting the account). */
export function showMe(user) {
  const was = state.me?.email ?? null;
  // answers that change one thing carry the member without the linked accounts: keep the ones known
  if (user && !user.links && state.me?.links && state.me.email === user.email) user = { ...user, links: state.me.links };
  state.me = user;
  if (user) state.pending = null;
  drawCards();
  connect(user ? api : null);
  if (user && user.email !== was) {
    syncStore(user);
    // the language and currency the member chose go with the account: a new browser takes them (the language for the
    // next visit to wizyclub.com, the currency at once); a choice made on this browser is saved to the account
    const chosen = savedLang();
    if (!chosen && user.lang) rememberLang(user.lang);
    else if (chosen && chosen !== user.lang) api("account/lang", { lang: chosen }).then(() => { user.lang = chosen; }).catch(() => {});
    if (user.currency && user.currency !== currencyCode()) chooseCurrency(user.currency);
    else if (!user.currency && currencyCode() !== "USD") api("account/currency", { currency: currencyCode() }).catch(() => {});
  }
  // signed out here, or the session ended elsewhere (expired, signed out on another device): the member's things leave
  // the page
  if (!user && (was || member.on)) leave();
}

document.addEventListener("wizy:currency", () => {
  const u = state.me, code = currencyCode();
  if (u && u.currency !== code) api("account/currency", { currency: code }).then(() => { u.currency = code; }).catch(() => {});
});
