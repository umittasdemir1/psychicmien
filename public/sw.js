// The service worker: shows WizyClub's notifications (api/src/push.ts) and opens their page on a tap. Nothing else: it
// keeps no pages and stands in front of no request. Registered only in a browser that turned notifications on.
const API = "https://api.wizyclub.com";
// Beside the words: a discount's figures (m.icon); otherwise nothing on Android, where the name already stands above (owner's
// choice, 2026-12-24; with no icon at all Chrome draws one of its own, so a clear one), and the logo on computers.
const LOGO = /Android/.test(navigator.userAgent) ? "/icons/blank-192.png" : "/icons/icon-192.png";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let m = {};
  try { m = e.data.json(); } catch { /* shown with the name alone */ }
  e.waitUntil(self.registration.showNotification(m.title || "WizyClub", {
    body: m.body || "", icon: m.icon || LOGO, badge: "/icons/badge-96.png", tag: m.tag, lang: m.lang,
    ...(m.image && { image: m.image }),
    dir: m.lang === "ar" ? "rtl" : "auto", data: { url: m.url || "/", id: m.id },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const { url, id } = e.notification.data ?? {};
  const to = new URL(url || "/", self.location.origin);
  if (to.origin !== self.location.origin) return;
  e.waitUntil(Promise.all([
    id ? fetch(`${API}/push/open`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) }).catch(() => {}) : null,
    self.clients.openWindow(to.href),
  ]));
});
