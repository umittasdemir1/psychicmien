// The button with the running light (SwirlLink.astro): waits until it is well in view, then plays once: the light goes round twice,
// and while it still fades the words move aside and the swirl is written (swirl-link.css).
import { ringLight, ROOM } from "./ring-light.js";

const LASTS = 4200; // both turns, in milliseconds
const WRITE_AT = 0.84; // of the light's time: it is nearly at rest and fading

function play(link) {
  const light = ringLight({
    w: link.offsetWidth, h: link.offsetHeight, scale: Math.min(devicePixelRatio || 1, 2),
    rtl: getComputedStyle(link).direction === "rtl", colours: link.dataset.colours.split(","), turns: 2,
  });
  const canvas = document.createElement("canvas");
  canvas.className = "swirl-link-light";
  canvas.style.inset = `${-ROOM}px`;
  canvas.width = light.width;
  canvas.height = light.height;
  link.append(canvas);
  const pen = canvas.getContext("2d"), picture = pen.createImageData(light.width, light.height);
  let time = 0, last = null;
  const step = (now) => {
    time += Math.min(now - (last ?? now), 50); // no leap after a pause
    last = now;
    const t = Math.min(time / LASTS, 1);
    light.paint(picture.data, t);
    pen.putImageData(picture, 0, 0);
    if (t >= WRITE_AT) link.dataset.play = "write";
    if (t < 1) requestAnimationFrame(step);
    else canvas.remove();
  };
  requestAnimationFrame(step);
}

if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const watch = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      watch.unobserve(target);
      play(target);
    }
  }, { threshold: 1, rootMargin: "0px 0px -12% 0px" });
  for (const link of document.querySelectorAll(".swirl-link")) {
    link.dataset.play = "wait";
    watch.observe(link);
  }
}
