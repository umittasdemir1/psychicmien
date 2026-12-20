// Links to a part of the same page (#readings, #tarot, #product-reviews) scroll to it, smoothly (base.css), without
// writing "#…" into the address bar. The skip link keeps the browser's own behaviour (it also moves the focus).
document.addEventListener("click", (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target instanceof Element ? e.target.closest('a[href^="#"]') : null;
  if (!a || a.classList.contains("skip-link")) return;
  const id = decodeURIComponent(a.getAttribute("href").slice(1));
  const target = id && document.getElementById(id);
  if (!target) return;
  e.preventDefault();
  target.scrollIntoView({ block: "start" });
});
