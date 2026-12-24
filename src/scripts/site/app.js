// "Get the app" (AppDialog.astro): the browser's own install question where it has one (Chrome, Edge and Samsung on Android
// and computers; its event is caught in Base.astro's head, as it may come before this file), the steps by hand elsewhere.
const dialog = document.querySelector(".app-dialog");
const agent = navigator.userAgent;
const apple = /iPhone|iPad|iPod/.test(agent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const way = apple ? "ios" : /Android/.test(agent) ? "android" : /Macintosh/.test(agent) && !/Chrome|Firefox/.test(agent) ? "mac" : "desktop";

async function get() {
  const ask = window.wzInstall;
  if (ask) {
    window.wzInstall = null; // it can be asked once; the browser gives a new one after a "no"
    try { await ask.prompt(); return; } catch { /* the steps instead */ }
  }
  dialog.querySelectorAll("[data-way]").forEach((l) => { l.hidden = l.dataset.way !== way; });
  dialog.showModal();
  dialog.focus({ focusVisible: false });
}
document.querySelectorAll("[data-app-get]").forEach((b) => {
  if (navigator.standalone) b.hidden = true; // an iPhone's home screen app
  b.addEventListener("click", get);
});
dialog.querySelector("[data-app-close]").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (e) => {
  const r = dialog.getBoundingClientRect();
  if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog.close();
});

// The card at the top end corner (AppCard.astro), five seconds after the site opens.
const card = document.querySelector(".app-card");
if (card) {
  const AWAY = "wz-app-closed", IN = "wz-app-in", SHOWN = "wz-app-shown", MONTH = 30 * 86400e3;
  const keep = (box, key, value) => { try { value == null ? box().removeItem(key) : box().setItem(key, value); } catch {} };
  const read = (box, key) => { try { return box().getItem(key); } catch { return null; } };
  const local = () => localStorage, visit = () => sessionStorage;
  const preview = new URLSearchParams(location.search).get("app") === "1";
  const inside = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const more = card.querySelector(".ac-more"), fold = card.querySelector(".ac-fold");

  const hide = () => {
    card.classList.remove("is-in");
    setTimeout(() => { card.hidden = true; }, 350);
  };
  // closed by the visitor: away for a month (a look with ?app=1 leaves no mark)
  const close = () => { if (!preview) keep(local, AWAY, String(Date.now())); hide(); };
  const show = () => {
    if (!preview) keep(visit, SHOWN, "1");
    card.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add("is-in")));
  };

  // Installed on this device: the app itself (it shares this storage on Android and computers) and the browser's word
  // leave a mark; the browser's offer to install means it is not there (any more).
  if (inside) keep(local, IN, "1");
  addEventListener("appinstalled", () => { window.wzInstall = null; keep(local, IN, "1"); if (!card.hidden) hide(); });
  const installed = async () => {
    if (window.wzInstall) { keep(local, IN, null); return false; }
    if (read(local, IN)) return true;
    try { return (await navigator.getInstalledRelatedApps()).length > 0; } catch { return false; }
  };
  // a page opened inside Instagram, Facebook, TikTok… cannot install; nor can Firefox on a computer
  const able = !/Instagram|FBAN|FBAV|TikTok|musical_ly|BytedanceWebview|Line\/|; wv\)/.test(agent) && (way !== "desktop" || /Chrome\//.test(agent));
  const away = () => Date.now() - Number(read(local, AWAY) ?? 0) < MONTH;
  const busy = () => document.hidden || !!document.querySelector("dialog[open], .site-menu[open], .cart-remind:not([hidden]), .dream-panel:not([hidden])");

  if (preview) setTimeout(show, 600);
  else if (!inside && able && !away() && !read(visit, SHOWN)) {
    let tries = 0;
    const attempt = async () => {
      if (away() || await installed()) return;
      if (busy()) { if (++tries < 30) setTimeout(attempt, 2000); return; }
      show();
    };
    setTimeout(attempt, 5000);
  }

  card.querySelector(".ac-x").addEventListener("click", () => { close(); });
  card.querySelector(".ac-go").addEventListener("click", () => { close(); get(); });
  fold.addEventListener("click", () => {
    const open = more.inert;
    card.querySelector(".ac-shots").hidden = false; // the pictures load at the first look only
    void more.offsetHeight;
    more.inert = !open;
    fold.setAttribute("aria-expanded", String(open));
    fold.textContent = open ? fold.dataset.less : fold.dataset.more;
  });
}
