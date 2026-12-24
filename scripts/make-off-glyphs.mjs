// Writes src/data/off-glyphs.json: the outlines of the few characters a discount is written with, in the site's own font
// (Commissioner, as in the menu's "My coupons"), so the notifications' pictures (src/pages/push/off/) are drawn the same
// on any computer, with no font installed. Run once by hand: node scripts/make-off-glyphs.mjs
import { writeFile } from "node:fs/promises";
import { create } from "fontkitten";

const text = encodeURIComponent("0123456789%$");
const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Commissioner:wght@700;800&text=${text}`)).text();
const out = {};
// the numbers are 800, the sign beside them 700 (menu.css, .coupon-off)
for (const [weight, chars] of [[800, "0123456789"], [700, "%$"]]) {
  const face = css.split("@font-face").find((b) => b.includes(`font-weight: ${weight}`));
  const url = face.match(/url\((.+?)\)/)[1];
  const font = create(Buffer.from(await (await fetch(url)).arrayBuffer()));
  for (const c of chars) {
    const g = font.glyphForCodePoint(c.codePointAt(0));
    out[c] = { w: g.advanceWidth / font.unitsPerEm, d: g.path.scale(1000 / font.unitsPerEm).toSVG() };
  }
}
await writeFile(new URL("../src/data/off-glyphs.json", import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
