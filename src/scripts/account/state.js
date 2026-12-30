// Who is signed in on this browser (`me`, as the API's publicUser gives it) and which step of signing up or in it is at
// (`pending`). showMe() applies a new answer everywhere: the menu's account cards, the member's own things (lists, cart,
// orders, coupons: only in the account, site/member.js), and the site language and currency the member uses.
import { chooseCurrency, chosenCurrency, currencyCode } from "../site/currency.js";
import { rememberLang, savedLang } from "../site/lang.js";
import { avatarSrc as cardAvatar, drawCards, fullName as cardName, rememberCard } from "../site/account-card.js";
import { forgetGuestCart, guestCart } from "../site/cart.js";
import { connect, fill, leave, member, memberSettled } from "../site/member.js";
import { forgetGuestPartner, guestPartner } from "../site/own-partner.js";
import { forgetGuestLists, guestLists, oldCopyOf, ready as savedReady } from "../site/saved.js";
import { api } from "./api.js";

// askTerms: the window asking a member from before 2026-12-20 to accept the terms (set by index.js: auth.js imports this file)
export const state = { me: null, pending: null, askTerms: null };
export const signedIn = () => !!state.me;

/** The member's picture and full name (site/account-card.js), the signed-in member's by default. */
export const avatarSrc = (u = state.me) => cardAvatar(u);
export const fullName = (u = state.me) => cardName(u);

// A member's lists, cart, orders and coupons come from the account. At sign-in, what this browser held as a guest
// (lists, cart) is added to the account (nothing is lost) and leaves the browser. A copy of the lists an older version
// of the site kept for a member is added too when it is theirs, and dropped when it is another member's.
async function syncStore(u, store) {
  const owner = oldCopyOf();
  if (owner && owner !== u.email) forgetGuestLists();
  const lists = guestLists(), cart = guestCart();
  const moving = lists.fav.length + cart.length > 0;
  // nothing to move: the account's things came with "me" (one request for the page), or are asked for now
  if (!moving && store) { fill(store); if (owner) forgetGuestLists(); return; }
  await savedReady;
  try {
    fill(moving ? await api("store/merge", { ...lists, cart }) : await api("store"));
    if (moving || owner) { forgetGuestLists(); forgetGuestCart(); }
  } catch {
    memberSettled(); // offline: the page carries on, empty, until the next visit
  }
}

/** Applies who is signed in (a user, or null after signing out or deleting the account); `store`: the member's things
 * when the answer carried them (GET /me). */
export function showMe(user, store) {
  const was = state.me?.email ?? null;
  // answers that change one thing carry the member without the linked accounts: keep the ones known
  if (user && !user.links && state.me?.links && state.me.email === user.email) user = { ...user, links: state.me.links };
  state.me = user;
  if (user) state.pending = null;
  drawCards(user);
  rememberCard(user);
  connect(user ? api : null);
  member.partner = user?.partner ?? null;
  document.dispatchEvent(new CustomEvent("wizy:news", { detail: user })); // the footer's newsletter form
  if (user && user.email !== was) {
    syncStore(user, store);
    // a guest who became a partner in this browser: the name goes with the account from now on
    const partner = guestPartner();
    if (partner && user.partner) forgetGuestPartner();
    else if (partner) api("partners/join", { whop: partner }).then((r) => { if (r.user) { forgetGuestPartner(); if (state.me?.id === r.user.id) member.partner = r.user.partner; } }).catch(() => {});
    // the language and currency the member chose go with the account: a new browser takes them (the language for the
    // next visit to wizyclub.com, the currency at once); a choice made on this browser is saved to the account
    const chosen = savedLang();
    if (!chosen && user.lang) rememberLang(user.lang);
    else if (chosen && chosen !== user.lang) api("account/lang", { lang: chosen }).then(() => { user.lang = chosen; }).catch(() => {});
    if (user.currency && user.currency !== currencyCode()) chooseCurrency(user.currency);
    else if (!user.currency && chosenCurrency()) api("account/currency", { currency: chosenCurrency() }).catch(() => {});
    // no acceptance of the terms on record (accounts from before 2026-12-20): asked once, here
    if (!user.terms) state.askTerms?.();
  }
  // signed out here, or the session ended elsewhere (expired, signed out on another device): the member's things leave
  // the page
  if (!user && (was || member.on)) leave();
}

document.addEventListener("wizy:currency", () => {
  const u = state.me, code = chosenCurrency();
  if (u && (u.currency ?? null) !== code) api("account/currency", { currency: code }).then(() => { u.currency = code; }).catch(() => {});
});
