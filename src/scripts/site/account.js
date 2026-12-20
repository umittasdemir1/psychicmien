// Member accounts on every page, at almost no cost: the account screens (src/scripts/account/) load only for a member
// who is signed in (the API's "wz_in" cookie says so), for one coming back from Google, or at a tap on the account card
// in the menu. While accounts are not open to all (ACCOUNTS.enabled), the card shows only in a browser that opened a
// page with ?accounts=1 (private testing; ?accounts=0 hides it again).
import { leave, member, memberSettled } from "./member.js";
import { forgetGuestLists, oldCopyOf } from "./saved.js";

const kit = document.getElementById("account-kit");
const KEY = "wizy.accounts";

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
    let screens = null;
    const load = () => (screens ??= import("../account/index.js").then((m) => m.start()).catch((e) => { memberSettled(); throw e; }));
    document.querySelectorAll(".menu-profile").forEach((card) => card.addEventListener("click", () => load().then((s) => s.open())));
    const back = ["auth_error", "auth_linked", "auth_step", "auth_signed_in"].some((k) => url.searchParams.has(k));
    if (back || member.on) load();
    // signed out while away, with a copy of a member's lists from an older version of the site: it leaves this browser
    else if (oldCopyOf()) forgetGuestLists();
  } else leave(false);
} else leave(false);
