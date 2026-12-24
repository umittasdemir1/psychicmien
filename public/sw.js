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

/** The two buttons under every notification (Android and computers; an iPhone shows none): open its page, or only mark it
 * as read, here and in the bell. */
const BUTTONS = { en: ["Open", "Mark as read"], es: ["Abrir", "Marcar como leída"], tr: ["Aç", "Okundu"], ar: ["فتح", "مقروء"], ru: ["Открыть", "Прочитано"] };
const buttons = (lang) => { const [open, read] = BUTTONS[lang] ?? BUTTONS.en; return [{ action: "open", title: open }, { action: "read", title: read }]; };

/** Read without opening: a member's in the account, a guest's in this browser; open pages count again. */
async function read({ note, url }, title) {
  if (note) await fetch(`${API}/notes/mark`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: note, mark: "read" }) });
  else {
    const box = await caches.open("wz-notes"), path = String(url).replace(/^\/[a-z]{2}\//, "");
    const list = await box.match("/notes").then((r) => r?.json()).catch(() => null) ?? [];
    const n = list.find((x) => x.path === path && x.title === title);
    if (!n) return;
    n.read = true;
    delete n.unread;
    await box.put("/notes", new Response(JSON.stringify(list), { headers: { "content-type": "application/json" } }));
  }
  for (const c of await self.clients.matchAll({ type: "window", includeUncontrolled: true })) c.postMessage({ note: true });
}

self.addEventListener("push", (e) => {
  let m = {};
  try { m = e.data.json(); } catch { /* shown with the name alone */ }
  e.waitUntil(self.registration.showNotification(m.title || "WizyClub", {
    body: m.body || "", icon: m.icon || LOGO, badge: "/icons/badge-96.png", tag: m.tag, lang: m.lang,
    ...(m.image && { image: m.image }),
    dir: m.lang === "ar" ? "rtl" : "auto", data: { url: m.url || "/", id: m.id, note: m.note }, actions: buttons(m.lang),
  }));
  e.waitUntil(keep(m));
  // an app brought back from the background loads no page, so it would keep an old copy of this file: looked for here too
  e.waitUntil(self.registration.update().catch(() => {}));
});

/** The page of a tapped notification. A window still open is brought forward and turned to it; if that does not show it, or
 * none is open, a new one is asked for. Android may not open an installed app that is fully closed from a tap on the
 * words, but did from the "Open" button (seen by the user, 2026-12-24): keep the buttons. The bell holds the notification too. A checkout is never turned away from. */
async function show(to) {
  const soon = (p) => Promise.race([p, new Promise((_, no) => setTimeout(no, 1000))]);
  try {
    const win = (await soon(self.clients.matchAll({ type: "window", includeUncontrolled: true }))).find((c) => !new URL(c.url).pathname.includes("/checkout/"));
    const front = win && await soon(win.focus());
    if (front && front.visibilityState === "visible" && await soon(front.navigate(to))) return;
  } catch { /* a new window */ }
  await self.clients.openWindow(to);
}

self.addEventListener("notificationclick", (e) => {
  const { url, id } = e.notification.data ?? {};
  e.notification.close();
  if (e.action === "read") return e.waitUntil(read(e.notification.data, e.notification.title).catch(() => {}));
  const to = new URL(url || "/", self.location.origin);
  if (to.origin === self.location.origin) {
    e.waitUntil(show(to.href).catch(() => {}));
    if (id) e.waitUntil(fetch(`${API}/push/open`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) }).catch(() => {}));
  }
});
