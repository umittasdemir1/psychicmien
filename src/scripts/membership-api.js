// The membership pages' calls to the members API, with this browser's cookies. `npm run dev`: ?demo=free|plus|premium|late|leaving
// answers from made-up memberships (membership-demo.js), never part of the built site.
import { fill, member, memberReady } from "./site/member.js";

const API = document.getElementById("account-kit")?.dataset.api;
const demo = import.meta.env.DEV && new URLSearchParams(location.search).has("demo") ? import("./membership-demo.js") : null;

export async function call(path, body) {
  if (demo) return (await demo).demoCall(path, body);
  const r = await fetch(`${API}/${path}`, body === undefined
    ? { credentials: "include" }
    : { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw Object.assign(new Error(j?.error?.message || `HTTP ${r.status}`), { code: j?.error?.code });
  if (j?.membership !== undefined && member.on) fill({ membership: j.membership }); // the other pages' copy follows
  return j;
}

/** Settles once it is known who this is. */
export const known = Promise.all([memberReady, demo]).then(([, d]) => { if (d) { Object.assign(member, d.demoMember()); document.dispatchEvent(new Event("wizy:member")); } });
export const signIn = () => document.querySelector(".menu-profile")?.click();
