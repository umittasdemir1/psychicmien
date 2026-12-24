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
