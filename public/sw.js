// The service worker: shows WizyClub's notifications (api/src/push.ts) and opens their page on a tap. Nothing else: it
// keeps no pages and stands in front of no request. Registered only in a browser that turned notifications on.
const API = "https://api.wizyclub.com";
// Beside the words: a discount's figures (m.icon); otherwise nothing on Android, where the name already stands above (owner's
// choice, 2026-12-24; with no icon at all Chrome draws one of its own, so a clear one), and the logo on computers.
const LOGO = /Android/.test(navigator.userAgent) ? "/icons/blank-192.png" : "/icons/icon-192.png";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

/** For the header's bell (src/scripts/site/notes.js): a guest's is kept in this browser, the newest twenty; open pages are told. */
async function keep(m) {
  if (m.keep) {
    const box = await caches.open("wz-notes");
    const old = await box.match("/notes").then((r) => r?.json()).catch(() => null) ?? [];
    const note = { kind: m.keep, at: Math.floor(Date.now() / 1000), title: m.title, body: m.body, path: String(m.url).replace(/^\/[a-z]{2}\//, ""), ...(m.icon && { icon: m.icon }) };
    // the same offer sent again stands once, and only the latest daily horoscope
    const rest = old.filter((n) => n.kind !== note.kind || (n.kind !== "daily" && n.path !== note.path) || (n.kind === "news" && n.title !== note.title));
    await box.put("/notes", new Response(JSON.stringify([note, ...rest].slice(0, 20)), { headers: { "content-type": "application/json" } }));
  }
  for (const c of await self.clients.matchAll({ type: "window", includeUncontrolled: true })) c.postMessage({ note: true });
}

self.addEventListener("push", (e) => {
  let m = {};
  try { m = e.data.json(); } catch { /* shown with the name alone */ }
  e.waitUntil(self.registration.showNotification(m.title || "WizyClub", {
    body: m.body || "", icon: m.icon || LOGO, badge: "/icons/badge-96.png", tag: m.tag, lang: m.lang,
    ...(m.image && { image: m.image }),
    dir: m.lang === "ar" ? "rtl" : "auto", data: { url: m.url || "/", id: m.id },
  }));
  e.waitUntil(keep(m));
  // an app brought back from the background loads no page, so it would keep an old copy of this file: looked for here too
  e.waitUntil(self.registration.update().catch(() => {}));
});

/** The page of a tapped notification. On Android an installed WizyClub that waits behind other apps may not come forward
 * when asked for a new window (seen 2026-12-24), so a window still open is brought forward and turned to the page; if that
 * does not show it, or none is open, a new one is asked for. A checkout is never turned away from. */
async function show(to, note) {
  const soon = (p) => Promise.race([p, new Promise((_, no) => setTimeout(no, 1000))]);
  try {
    const all = await soon(self.clients.matchAll({ type: "window", includeUncontrolled: true }));
    note(`windows ${all.map((c) => `${c.visibilityState}${c.focused ? "+focus" : ""}/${c.frameType}`).join(",") || "none"}`);
    const win = all.find((c) => !new URL(c.url).pathname.includes("/checkout/"));
    const front = win && await soon(win.focus());
    if (win) note(`focus ${front?.visibilityState}${front?.focused ? "+focus" : ""}`);
    if (front && front.visibilityState === "visible" && await soon(front.navigate(to))) return note("navigated");
  } catch (e) { note(`stopped ${e?.name ?? "late"}`); }
  note("asking");
  const made = await self.clients.openWindow(to);
  note(`opened ${made ? made.visibilityState : "null"}`);
}

self.addEventListener("notificationclick", (e) => {
  const { url, id } = e.notification.data ?? {};
  const to = new URL(url || "/", self.location.origin);
  if (to.origin === self.location.origin) {
    // For a while (#55, 2026-12-24): what each step gave, no more than that, so a tap that opens nothing can be understood.
    const t = Date.now(), steps = [], note = (s) => { steps.push(`${Date.now() - t}ms ${s}`); };
    const tell = () => fetch(`${API}/push/open`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ trace: steps.join("; ") }) }).catch(() => {});
    const done = show(to.href, note).catch((x) => note(`refused ${x?.name}: ${x?.message}`));
    e.waitUntil(Promise.race([done, new Promise((ok) => setTimeout(ok, 6000))]).then(tell));
    if (id) e.waitUntil(fetch(`${API}/push/open`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) }).catch(() => {}));
  }
  e.notification.close();
});
