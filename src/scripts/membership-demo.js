// Only in `npm run dev`: made-up memberships for the membership pages (?demo=…), without a member or a running API.
const now = Math.floor(Date.now() / 1000), DAY = 86400;
const kind = new URLSearchParams(location.search).get("demo");
const base = { tier: "plus", currency: "USD", price: null, status: "active", start: now - 3 * DAY, until: now + 27 * DAY, cancel: false, nextTier: null, manage: null, ready: true, next: now + 11 * DAY, discount: 15, profile: null, offer: { percent: 20, price: 11.99 } };
let m = kind === "free" ? null : { ...base, ...{ premium: { tier: "premium", ready: false, discount: 20 }, late: { status: "past_due", ready: false, discount: 0, manage: "#" }, leaving: { cancel: true, ready: false, next: null } }[kind] };

export const demoMember = () => (kind === "guest" ? { on: false } : { on: true, tag: "demo", membership: m, cart: JSON.parse(localStorage["wizy.cart"] ?? "[]") });
export async function demoCall(path, body) {
  await new Promise((r) => setTimeout(r, 500));
  if (path === "membership/cancel") m = { ...m, cancel: true, nextTier: null };
  if (path === "membership/stay") m = { ...m, price: 11.99, offer: null };
  if (path === "membership/resume") m = { ...m, cancel: false };
  if (path === "membership/change") m = { ...m, nextTier: body.tier === m.tier ? null : body.tier };
  if (path === "membership/reading") { m = { ...m, ready: false, profile: body }; return { order: "cr_demo000000001", membership: m }; }
  if (path === "membership/discount") { if (new URLSearchParams(location.search).has("fail")) throw new Error("demo"); return { code: "MDEMO", percent: m.discount }; }
  if (path === "membership/start") return { plan: "plan_demo", member: "demo", price: 14.99, currency: "USD" };
  return { membership: m, credits: [], payments: m ? [{ id: "pay_demo2", amount: 14.99, currency: "USD", refunded: 0, at: now - 3 * DAY }, { id: "pay_demo1", amount: 14.99, currency: "USD", refunded: 14.99, at: now - 33 * DAY }] : [] };
}
