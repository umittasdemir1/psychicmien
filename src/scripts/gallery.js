// A reading's pictures: a thumbnail, or the arrows beside the big picture (and the arrow keys on them), show a picture
// in the big frame.
(() => {
  const photo = document.getElementById("product-photo");
  const thumbs = [...document.querySelectorAll(".product-thumb")];
  let current = 0;
  const show = (i) => {
    if (!photo || !thumbs.length) return;
    current = (i + thumbs.length) % thumbs.length;
    const b = thumbs[current];
    photo.srcset = b.dataset.srcset;
    photo.src = b.dataset.src;
    thumbs.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    b.scrollIntoView({ block: "nearest", inline: "nearest" });
  };
  thumbs.forEach((b, i) => b.addEventListener("click", () => show(i)));
  // In a right-to-left page the arrows point the other way, so "next" is still the arrow on the reading side.
  const rtl = document.documentElement.dir === "rtl";
  document.querySelectorAll(".product-step").forEach((b) =>
    b.addEventListener("click", () => show(current + Number(b.dataset.step))),
  );
  document.querySelector(".product-main")?.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const forward = (e.key === "ArrowRight") !== rtl;
    show(current + (forward ? 1 : -1));
  });
})();
