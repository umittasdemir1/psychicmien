// A light running round a pill-shaped button (swirl-link.js): a thin line with a soft glow, in the given colours from its tail to
// its head, melting away at both ends. Painted pixel by pixel: each pixel near the edge knows once and for all how far along the
// edge it lies and how strongly it is lit, so the light goes at one pace on the straights and round the ends.
const smooth = (from, to, x) => { const t = Math.min(Math.max((x - from) / (to - from), 0), 1); return t * t * (3 - 2 * t); };
const STEPS = 512;

/** The light's room outside the button, in CSS pixels. */
export const ROOM = 10;

/**
 * For a button of w × h CSS pixels: the picture's size in device pixels, and paint(data, t), t from 0 to 1 for `turns` turns.
 * It sets off softly from the middle of the start side, and comes to rest and fades there.
 */
export function ringLight({ w, h, scale, rtl, colours, turns }) {
  const width = Math.round((w + 2 * ROOM) * scale), height = Math.round((h + 2 * ROOM) * scale);
  const r = h / 2 - 0.5, half = Math.max(w / 2 - h / 2, 0); // the line runs on the button's own border
  const quarter = (Math.PI * r) / 2, round = 4 * quarter + 4 * half;

  const found = []; // for each lit pixel: its place, how far along the edge, strength
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      const x = ((px + 0.5) / scale - ROOM - w / 2) * (rtl ? -1 : 1), y = (py + 0.5) / scale - ROOM - h / 2;
      const over = Math.max(Math.abs(x) - half, 0), off = Math.hypot(over, y) - r;
      if (Math.abs(off) > ROOM - 1) continue;
      let at;
      if (over === 0) at = y < 0 ? quarter + x + half : 3 * quarter + 3 * half - x;
      else if (x > 0) at = quarter + 2 * half + r * Math.atan2(x - half, -y);
      else { const a = r * Math.atan2(Math.abs(y), -(x + half)); at = y < 0 ? a : round - a; }
      const strength = Math.exp(-((off / 0.85) ** 2)) + 0.3 * Math.exp(-((off / 3.4) ** 2)) * smooth(ROOM - 1, ROOM - 4, Math.abs(off));
      if (strength > 0.004) found.push((py * width + px) * 4, at, Math.min(strength, 1));
    }
  }

  const lit = Float32Array.from(found); // plain numbers in a row, quick to go through at every frame

  const rgb = colours.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  const look = Float32Array.from(Array.from({ length: STEPS + 1 }, (_, i) => {
    const u = i / STEPS, k = u * (rgb.length - 1), n = Math.min(Math.floor(k), rgb.length - 2);
    return [...rgb[n].map((v, j) => v + (rgb[n + 1][j] - v) * (k - n)), smooth(0, 0.5, u) * smooth(1, 0.74, u)];
  }).flat());

  function paint(data, t) {
    data.fill(0);
    const head = (turns * round * (1 - Math.cos(Math.PI * t))) / 2;
    const long = round * (0.3 + 0.4 * Math.sin(Math.PI * t)); // short at rest, long in full run
    const shown = 255 * smooth(0, 0.14, t) * smooth(1, 0.78, t);
    const front = (head + long * 0.2) % round;
    for (let n = 0; n < lit.length; n += 3) {
      let behind = front - lit[n + 1];
      if (behind < 0) behind += round;
      if (behind >= long) continue;
      const i = lit[n], c = Math.round((1 - behind / long) * STEPS) * 4;
      data[i] = look[c]; data[i + 1] = look[c + 1]; data[i + 2] = look[c + 2]; data[i + 3] = look[c + 3] * lit[n + 2] * shown;
    }
  }
  return { width, height, paint };
}
