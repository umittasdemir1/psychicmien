// Member accounts on every page, at almost no cost: the account screens (src/scripts/account/) load only for a member
// who is signed in (the API's "wz_in" cookie says so), for one coming back from Google, or at a tap on the account card
// in the menu. While accounts are not open to all (ACCOUNTS.enabled), the card shows only in a browser that opened a
// page with ?accounts=1 (private testing; ?accounts=0 hides it again).
import { drawCards, keptCard, rememberCard } from "./account-card.js";
import { leave, member, memberSettled } from "./member.js";
import { forgetGuestLists, oldCopyOf } from "./saved.js";

const kit = document.getElementById("account-kit");
const KEY = "wizy.accounts";
let load = null;
/** A member's notification settings, in their account; false for a visitor without one (push.js shows its own window). */
export const memberPush = async (sign) => { if (!member.on || !load) return false; try { return (await load()).push(sign); } catch { return false; } };

if (kit) {
  const url = new URL(location.href);
  const test = url.searchParams.get("accounts");
  if (test !== null) {
    try { if (test === "1") localStorage.setItem(KEY, "1"); else localStorage.removeItem(KEY); } catch {}
    url.searchParams.delete("accounts");
    history.replaceState(history.state, "", url.pathname + url.search + url.hash);
  }
  let testing = false;
  try { testing = localStorage.getItem(KEY) === "1"; } catch {}
  if (kit.dataset.enabled === "1" || testing) {
    document.querySelectorAll("[data-account]").forEach((n) => { n.hidden = false; });
    // A member's page: the card shows them at once (wz_me), and "who is this" is asked now, while the account screens
    // are still loading, in one request that also brings their lists, cart, orders and coupons.
    let early = null;
    if (member.on) {
      const kept = keptCard();
      if (kept) drawCards(kept);
      early = fetch(`${kit.dataset.api}/me`, { credentials: "include" }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))));
      early.catch(() => {});
    } else if (keptCard()) rememberCard(null);
    let screens = null;
    load = () => (screens ??= import("../account/index.js").then((m) => m.start(early)).catch((e) => { memberSettled(); throw e; }));
    document.querySelectorAll(".menu-profile").forEach((card) => card.addEventListener("click", () => load().then((s) => s.open())));
    const back = ["auth_error", "auth_linked", "auth_step", "auth_signed_in"].some((k) => url.searchParams.has(k))
      || (import.meta.env.DEV && url.searchParams.has("agreement")); // the local preview (account/demo.js)
    if (back || member.on) load();
    // signed out while away, with a copy of a member's lists from an older version of the site: it leaves this browser
    else if (oldCopyOf()) forgetGuestLists();
  } else leave(false);
} else leave(false);
