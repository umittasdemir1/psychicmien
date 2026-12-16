// Makes the site's default social preview image (public/images/og.jpg, 1200 × 630) and the square logo for search
// engines' structured data (public/images/logo-512.png). Run once by hand after the logo or the deck pictures change:
//   node scripts/make-og-image.mjs
// Not part of the build: the outputs are committed like any other picture.
import sharp from "sharp";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const file = (p) => new URL(p, root);

const W = 1200, H = 630;

// The logo (dark-on-light version), large, on the left half.
const logoSvg = await readFile(file("public/images/logo-light.svg"));
const logo = await sharp(logoSvg, { density: 1200 }).resize({ width: 560 }).png().toBuffer();
const logoMeta = await sharp(logo).metadata();

// Two of our own cards on the right, slightly turned, with a soft shadow.
const card = async (path, angle) => {
  const pic = await sharp(await readFile(file(path)))
    .resize({ width: 250, height: 375, fit: "cover" })
    .composite([{ input: Buffer.from(`<svg width="250" height="375"><rect width="250" height="375" rx="16" fill="#fff"/></svg>`), blend: "dest-in" }])
    .png().toBuffer();
  return sharp(pic).rotate(angle, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
};
const fool = await card("src/assets/tarot/00-fool.png", -7);
const star = await card("src/assets/tarot/17-star.png", 6);

const shadow = Buffer.from(
  `<svg width="${W}" height="${H}"><defs><filter id="b"><feGaussianBlur stdDeviation="18"/></filter></defs>
   <g filter="url(#b)" fill="rgb(0,0,0)" fill-opacity="0.18">
     <rect x="690" y="150" width="250" height="375" rx="16" transform="rotate(-7 815 337)"/>
     <rect x="880" y="140" width="250" height="375" rx="16" transform="rotate(6 1005 327)"/>
   </g></svg>`,
);
// A thin band in the brand gradient along the bottom.
const band = Buffer.from(
  `<svg width="${W}" height="14"><defs><linearGradient id="g"><stop offset="0" stop-color="#c92519"/><stop offset=".5" stop-color="#9a2a33"/><stop offset="1" stop-color="#722f37"/></linearGradient></defs><rect width="${W}" height="14" fill="url(#g)"/></svg>`,
);

await sharp({ create: { width: W, height: H, channels: 4, background: "#ffffff" } })
  .composite([
    { input: shadow, left: 0, top: 0 },
    { input: logo, left: 80, top: Math.round((H - logoMeta.height) / 2) },
    { input: fool, left: 660, top: 110 },
    { input: star, left: 860, top: 100 },
    { input: band, left: 0, top: H - 14 },
  ])
  .flatten({ background: "#ffffff" })
  .jpeg({ quality: 86, mozjpeg: true })
  .toFile(fileURLToPath(file("public/images/og.jpg")));

// The swirl, black on white, square: Google wants a raster logo of at least 112 × 112 on a plain background.
const swirl = (await readFile(file("public/favicon.svg"), "utf8")).replace(/@media[^}]*}[^}]*}/, "");
await sharp(Buffer.from(swirl), { density: 2400 })
  .resize({ width: 400, height: 400, fit: "contain", background: "#ffffff" })
  .extend({ top: 56, bottom: 56, left: 56, right: 56, background: "#ffffff" })
  .flatten({ background: "#ffffff" })
  .png({ compressionLevel: 9 })
  .toFile(fileURLToPath(file("public/images/logo-512.png")));

console.log("public/images/og.jpg, public/images/logo-512.png written");
