// The visitor's own partner name (their Whop username, #36), when they are a partner: a member's is in the account
// (`users.partner`, on every device), a guest's only in this browser until they sign in (account/state.js moves it).
// Not to be confused with the partner who brought this visitor (site/source.js, partnerCode).
import { member } from "./member.js";

const KEY = "wz_own_partner";
export function guestPartner() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}
export function forgetGuestPartner() {
  try { localStorage.removeItem(KEY); } catch { /* storage off */ }
}
export const ownPartner = () => (member.on ? member.partner : guestPartner());

/** A name Whop has just taken; `inAccount`: the API wrote it into the member's account. */
export function keepPartner(name, inAccount) {
  if (inAccount) { member.partner = name; forgetGuestPartner(); return; }
  try { localStorage.setItem(KEY, name); } catch { /* storage off: asked again next time */ }
}
