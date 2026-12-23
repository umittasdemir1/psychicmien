// A list that folds shut near the end of what scrolls (the footer, the phone menu) makes it shorter, and the browser
// then slides everything down to fill the screen. `hold` keeps `box` as tall as the screen needs just before the fold,
// so only the list itself moves; the room left over goes, out of sight, as the visitor scrolls back up.
export function holder(box, scroller) {
  const page = !scroller;
  const s = scroller ?? document.scrollingElement;
  const under = () => Math.max(0, s.scrollHeight - s.scrollTop - (page ? innerHeight : s.clientHeight));
  let least = 0;
  const set = (px) => { least = Math.max(0, px); box.style.minBlockSize = least ? `${least}px` : ""; };
  (scroller ?? window).addEventListener("scroll", () => {
    if (!least) return;
    const need = box.offsetHeight - under();
    if (need < least) set(need);
  }, { passive: true });
  return { hold: () => set(box.offsetHeight - under()), free: () => set(0) };
}
