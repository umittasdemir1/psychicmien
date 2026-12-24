// While a window or a side panel is open, the page behind it never moves: a swipe or the wheel scrolls what is under the
// finger inside the window, and where there is nothing (more) to scroll there, it does nothing, instead of going on to
// the page. Each window on the page gets this here; the account's, made when opened, ask for it (account/ui.js).
export function holdPage(dialog) {
  let x = 0, y = 0;
  /** Whether something between the finger and the window's edge can still scroll that way (`dy` > 0: towards its end). */
  const moves = (from, dy) => {
    for (let n = from instanceof Element ? from : from?.parentElement; n; n = n === dialog ? null : n.parentElement) {
      if (n.scrollHeight <= n.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(n).overflowY)) continue;
      if (dy > 0 ? n.scrollTop + n.clientHeight < n.scrollHeight - 1 : n.scrollTop > 0) return true;
    }
    return false;
  };
  dialog.addEventListener("touchstart", (e) => { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
  dialog.addEventListener("touchmove", (e) => {
    if (e.touches.length > 1 || !e.cancelable) return; // two fingers: zooming
    const dx = x - e.touches[0].clientX, dy = y - e.touches[0].clientY;
    if (Math.abs(dy) > Math.abs(dx) && !moves(e.target, dy)) e.preventDefault();
  }, { passive: false });
  dialog.addEventListener("wheel", (e) => { if (!e.ctrlKey && Math.abs(e.deltaY) > Math.abs(e.deltaX) && !moves(e.target, e.deltaY)) e.preventDefault(); }, { passive: false });
}
document.querySelectorAll("dialog").forEach(holdPage);
