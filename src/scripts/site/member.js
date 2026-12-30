// A signed-in member's own things: favourites, the cart, orders and coupons. They live only in the account
// (the members API's database): the page holds them in memory while it is open, never in the browser's storage. A
// guest's lists and cart stay in this browser (localStorage) and move into the account at sign-in (account/state.js).
// Open tabs of the same browser keep each other up to date (BroadcastChannel), without asking the API again.
//
// `member.on` starts from the API's "signed in" marker cookie, so a member's page never shows the guest's cart first;
// `memberReady` settles once the account's things have arrived (or it is clear there are none: guest, offline).

// `partner` (their Whop username, own-partner.js) comes with who they are, not with these (account/state.js).
export const member = { on: /(?:^|;\s*)wz_in=1/.test(document.cookie), fav: [], cart: [], orders: [], coupons: [], notes: [], seen: 0, tag: null, membership: null, partner: null };
const PARTS = ["fav", "cart", "orders", "coupons", "notes", "seen", "tag", "membership"];

let settle;
export const memberReady = new Promise((r) => { settle = r; });
if (!member.on) settle();
/** Nothing more will come (the account screens could not load, or failed to reach the API): the page carries on. */
export const memberSettled = () => settle();

let sender = null;
// Each local change counts; an answer is shown only if no newer change was made meanwhile (its own answer will follow),
// so quick taps never flicker back.
let changes = 0;
/** A change made on the page that will be sent later (the cart waits a moment for more taps). */
export const touch = () => ++changes;
/** account/state.js hands over its API call when a member is signed in (null when signed out). */
export const connect = (fn) => { sender = fn; };

const channel = "BroadcastChannel" in window ? new BroadcastChannel("wizy-member") : null;
const changed = () => document.dispatchEvent(new Event("wizy:member"));

/** An answer of the account applied: each part it carries (lists, cart, orders, coupons) replaces the page's. */
export function fill(store, share = true) {
  member.on = true;
  for (const k of PARTS) if (store?.[k] !== undefined) member[k] = store[k];
  settle();
  changed();
  if (share) channel?.postMessage(store);
}

/** Signed out (here or in another tab), or the session ended: the member's things leave the page. */
export function leave(share = true) {
  Object.assign(member, { on: false, fav: [], cart: [], orders: [], coupons: [], notes: [], seen: 0, tag: null, membership: null, partner: null });
  settle();
  changed();
  if (share) channel?.postMessage({ out: true });
}

/** A change goes to the account (`method`: PUT, DELETE, POST); its answer is what the page shows next. When it
 * fails, the account's state is read again, so the page never shows what the account does not hold. */
export async function send(path, body, method) {
  const mine = ++changes;
  await memberReady;
  if (!member.on || !sender) return;
  try {
    const answer = await sender(path, body, method);
    if (mine === changes) fill(answer);
    else channel?.postMessage(answer); // other tabs still follow
  } catch {
    if (mine !== changes) return;
    try { fill(await sender("store")); } catch { /* offline: kept as shown until the next answer */ }
  }
}

/** The account's things read again, when something new is known to have arrived there. */
export async function refresh() {
  await memberReady;
  if (!member.on || !sender) return;
  const mine = changes;
  try { const answer = await sender("store"); if (mine === changes) fill(answer); } catch { /* offline: at the next page */ }
}

channel?.addEventListener("message", (e) => {
  if (e.data?.out) { if (member.on) leave(false); }
  else if (member.on) fill(e.data, false);
});
