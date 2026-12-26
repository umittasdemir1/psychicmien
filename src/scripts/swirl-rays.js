// The swirl's icons drift slowly, each at its own pace, and their lines swim along: a line's start stays at the swirl, its end goes
// with the icon, its bends follow a little later (SwirlRays.astro). Still when out of sight or when the device asks for less motion.
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const WIDTH = 480; // the drawing's own width (its viewBox)
const DRIFT = 10; // how far an icon goes from its place, in the drawing's units

for (const box of document.querySelectorAll(".swirl-rays")) {
  const icons = [...box.querySelectorAll(".swirl-rays-icon")];
  const rays = [...box.querySelectorAll("path[data-ray]")].map((path, i) => ({
    path, icon: icons[i], line: path.getAttribute("d"), at: path.getAttribute("d").match(/-?[\d.]+/g).map(Number), pace: 0.62 + ((i * 5) % 7) * 0.05, phase: i * 2.4,
  }));
  let time = 0, last = 0, frame = 0, seen = false;

  const draw = () => {
    const scale = box.clientWidth / WIDTH, grow = Math.min(time / 2.5, 1), reach = DRIFT * grow * grow * (3 - 2 * grow); // sets off softly
    for (const { path, icon, at, pace, phase } of rays) {
      const x = (late) => reach * Math.sin((time - late) * pace + phase) - reach * 0.3 * Math.sin((time - late) * pace * 1.7);
      const y = (late) => reach * Math.cos((time - late) * pace * 0.8 + phase * 1.3);
      const [x0, y0, x1, y1, x2, y2, x3, y3] = at;
      path.setAttribute("d", `M${x0} ${y0}C${[x1 + x(1.6) * 0.7, y1 + y(1.6) * 0.7, x2 + x(0.7), y2 + y(0.7), x3 + x(0), y3 + y(0)].map((n) => n.toFixed(2)).join(" ")}`);
      icon.style.transform = `translate(${(x(0) * scale).toFixed(2)}px, ${(y(0) * scale).toFixed(2)}px) rotate(${(x(0.4) * 0.5).toFixed(2)}deg)`;
    }
  };
  const step = (now) => {
    time += Math.min((now - last) / 1000, 0.05); // no leap after a pause
    last = now;
    draw();
    frame = requestAnimationFrame(step);
  };
  const run = () => {
    cancelAnimationFrame(frame);
    if (calm.matches) {
      time = 0;
      for (const { path, icon, line } of rays) { path.setAttribute("d", line); icon.style.transform = ""; }
    } else if (seen) {
      last = performance.now();
      frame = requestAnimationFrame(step);
    }
  };
  new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; run(); }).observe(box);
  calm.addEventListener("change", run);
}
