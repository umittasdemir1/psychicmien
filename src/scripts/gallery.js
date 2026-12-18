// The gallery: a thumbnail shows its picture in the big frame.
(() => {
  const photo = document.getElementById("product-photo");
  const thumbs = [...document.querySelectorAll(".product-thumb")];
  thumbs.forEach((b) => b.addEventListener("click", () => {
    photo.srcset = b.dataset.srcset;
    photo.src = b.dataset.src;
    thumbs.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  }));
})();
