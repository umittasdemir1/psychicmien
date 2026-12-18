// A quote too long for its card ends in "…"; the card then opens the whole review in a window.
(() => {
  const list = document.querySelector(".reviews"), dialog = document.querySelector(".review-dialog");
  if (!list || !dialog) return;
  const body = dialog.querySelector(".review-dialog-body");
  const open = (fig) => {
    body.replaceChildren(fig.cloneNode(true));
    body.querySelector(".review").removeAttribute("tabindex");
    body.querySelector(".review").removeAttribute("role");
    body.querySelector(".review").removeAttribute("aria-label");
    dialog.showModal();
  };
  const mark = () => list.querySelectorAll(".review").forEach((fig) => {
    const p = fig.querySelector("blockquote p");
    const cut = p.scrollHeight > p.clientHeight + 1;
    fig.classList.toggle("cut", cut);
    if (cut) { fig.tabIndex = 0; fig.setAttribute("role", "button"); fig.setAttribute("aria-label", list.dataset.more); }
    else { fig.removeAttribute("tabindex"); fig.removeAttribute("role"); fig.removeAttribute("aria-label"); }
  });
  list.addEventListener("click", (e) => {
    const fig = e.target.closest(".review.cut");
    if (fig && !e.target.closest("a")) open(fig);
  });
  list.addEventListener("keydown", (e) => {
    const fig = e.target.closest?.(".review.cut");
    if (fig && e.target === fig && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); open(fig); }
  });
  dialog.querySelector(".review-dialog-x").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  addEventListener("resize", mark);
  document.fonts?.ready.then(mark);
  mark();
})();
