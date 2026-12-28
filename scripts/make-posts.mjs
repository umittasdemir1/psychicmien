// The first nine Instagram posts (#13), 1080 × 1350, in English, numbered in the order they are posted; the signs fall
// in the middle column of the profile. Drawn as the pins are:
//   npm run build, then: CHROME=<chrome-headless-shell> node scripts/make-posts.mjs → social/instagram/posts/*.jpg
// Their captions: social/instagram/posts/captions.md.
import { mkdir } from "node:fs/promises";
import { CARDS, SIGNS, artUrl, draw, faces, family, logo } from "./lib/social.mjs";

const POSTS = ["death", "scorpio", "the-lovers", "the-tower", "leo", "the-moon", "the-devil", "pisces", "the-fool"];

const html = (card, [, art, name, line]) => `<!doctype html><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box;margin:0}
body{width:1080px;height:1350px;background:#fad9bd;color:#1c1615;font-family:${family};text-align:center;position:relative}
.top{position:absolute;inset-inline:90px;top:44px}
.kind{font-size:34px;font-weight:600;color:#a81d12}
h1{font-size:100px;line-height:1.15;font-weight:700;font-variation-settings:"FLAR" 100;white-space:nowrap}
.pic{position:absolute;top:238px;height:780px;box-shadow:0 22px 60px #0002;${card ? "left:170px;width:740px;border-radius:44px;object-fit:cover;object-position:top" : "left:150px;width:780px;border-radius:50%"}}
p{position:absolute;inset-inline:110px;top:1062px;height:112px;display:grid;align-content:center;font-size:42px;line-height:1.32;font-weight:500;text-wrap:balance}
.logo{position:absolute;inset-inline:0;top:1226px}.logo svg{height:64px;width:auto}.logo path{stroke:none}
</style><div class="top"><div class="kind">${card ? "Tarot card meaning" : "Zodiac sign"}</div><h1>${name}</h1></div>
<img class="pic" src="${artUrl(card, art)}"><p>${line}</p><div class="logo">${logo}</div>`;

const OUT = "social/instagram/posts";
await mkdir(OUT, { recursive: true });
await draw(POSTS.map((slug, i) => {
  const pin = [...CARDS, ...SIGNS].find((p) => p[0] === slug);
  return { name: `${i + 1}-${slug}`, html: html(CARDS.includes(pin), pin) };
}), OUT, 1080, 1350);
console.log(`${POSTS.length} posts`);
