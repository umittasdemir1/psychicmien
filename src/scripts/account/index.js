// The account screens, loaded only when needed (src/scripts/site/account.js): when the member is signed in, comes back
// from Google, or taps the account card in the menu. start() asks the API who this is (one request, GET /me, which
// also brings a member's lists, cart, orders and coupons) and carries on with whatever the
// address says happened (back from Google: signed in, a step to finish, a link made, a problem).
import { api, friendly } from "./api.js";
import { authDialog, resume, termsDialog } from "./auth.js";
import { accountDialog, contactDialog, linksDialog } from "./profile.js";
import { memberSettled } from "../site/member.js";
import { showMe, state } from "./state.js";
import { toast } from "./ui.js";
import { ready, t } from "./words.js";

state.askTerms = termsDialog;

const RETURN = ["auth_error", "auth_linked", "auth_step", "auth_signed_in"];

/** `early`: the answer of GET /me, asked for by site/account.js while this file was still loading (or null). */
export async function start(early = null) {
  const me = early ?? api("me");
  me.catch(() => {}); // read below, after the words
  await ready;
  const url = new URL(location.href);
  const [error, linked, step, signed] = RETURN.map((k) => url.searchParams.get(k));
  if (RETURN.some((k) => url.searchParams.has(k))) {
    RETURN.forEach((k) => url.searchParams.delete(k));
    history.replaceState(history.state, "", url.pathname + url.search + url.hash);
  }
  try {
    const r = await me;
    state.pending = r.pending || null;
    showMe(r.user, r.store);
  } catch {
    memberSettled(); // offline: the card keeps "Sign in"
  }
  if (linked || error === "LINK_TAKEN") { if (state.me) linksDialog({ linked, error: error ? friendly({ code: error }) : "" }); }
  else if (error) authDialog("login", { notice: friendly({ code: error }) });
  else if (step && state.pending) resume();
  else if (signed && state.me) toast(t("signedIn"));
  // the local preview of an agreement (npm run dev only; left out of the built site)
  if (import.meta.env.DEV && url.searchParams.get("agreement") === "demo") import("./demo.js").then((m) => m.demoAgreement());
  return {
    open: () => (state.me ? accountDialog() : resume()),
    /** The notifications, in Contact preferences; false when nobody is signed in after all. */
    push: (sign) => { if (state.me) contactDialog({ push: true, sign }); return !!state.me; },
  };
}
