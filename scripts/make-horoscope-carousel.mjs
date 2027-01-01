// The day's horoscopes as four carousels of five pages, 1080 × 1350, in English (#80): a cover, three signs, a page each, and who
// we are. Five, as Pinterest takes no more in one pin; the signs go in the zodiac's order, three to a carousel.
// Every word on the signs' pages is taken as it stands from src/data/horoscopes/daily.json; nothing is written or drawn by an AI here.
//   npm run build, then: CHROME=<chrome-headless-shell> node scripts/make-horoscope-carousel.mjs [YYYY-MM-DD] → social/carousel/<day>/*.jpg
import { mkdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { SIGNS, artUrl, draw, faces, family, logo } from "./lib/social.mjs";

const day = process.argv[2] ?? new Date().toISOString().slice(0, 10);
const texts = JSON.parse(await readFile("src/data/horoscopes/daily.json", "utf8")).days.find((d) => d.date === day)?.texts.en;
if (!texts) throw new Error(`no horoscopes for ${day}`);
const date = new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });

const DATES = ["March 21 – April 19", "April 20 – May 20", "May 21 – June 20", "June 21 – July 22", "July 23 – August 22", "August 23 – September 22",
  "September 23 – October 22", "October 23 – November 21", "November 22 – December 21", "December 22 – January 19", "January 20 – February 18", "February 19 – March 20"];
// fire, earth, air, water: the band behind the sign
const BANDS = ["#c23a26", "#2f6b57", "#e3a13a", "#1f4e79"];
const sentences = (s, n) => s.match(/[^.!?]+[.!?]+/g).slice(0, n).map((x) => x.trim());
const medallion = (name) => `file://${resolve("src/assets/medallions", name)}.webp`;
const white = logo.replaceAll(/#(?:0a0a0a|000000|000)\b/gi, "#fff");

const page = (style, body) => `<!doctype html><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box;margin:0}
body{width:1080px;height:1350px;background:#fdf3e7;color:#1c1615;font-family:${family};position:relative;overflow:hidden;display:flow-root;text-wrap:pretty}
h1{font-weight:700;font-variation-settings:"FLAR" 100;line-height:1.1}
.logo svg{height:58px;width:auto;display:block;margin:auto}.logo path{stroke:none}
${style}</style>${body}`;

const red = "body{background:linear-gradient(135deg,#c82418,#722f38);color:#fff;text-align:center}";
// the user's own picture (social/carousel/cover.webp); its empty sky holds the words, the day between its two top stars
const cover = (signs) => page(`body{background:#012a3a url("file://${resolve("social/carousel/cover.webp")}") center/cover;color:#fff;text-align:center}
.date{position:absolute;inset-inline:0;top:42px;font-size:40px;font-weight:600;line-height:1.3;color:#ffd35c}
h1{position:absolute;inset-inline:0;top:104px;font-size:108px}
.signs{position:absolute;inset-inline:0;top:240px;font-size:50px;font-weight:700;line-height:1.3;color:#ffd35c;display:flex;justify-content:center;gap:56px}
.foot{position:absolute;inset:auto 0 0;height:230px;background:linear-gradient(#0000,#0006 45%,#000a)}.logo{position:absolute;inset-inline:0;bottom:48px}.logo svg{height:70px}.logo path{fill:#fff}`,
`<div class="date">${date}</div><h1>Today’s horoscope</h1><div class="signs">${signs.map(([, , name]) => `<span>${name}</span>`).join("")}</div><div class="foot"></div><div class="logo">${white}</div>`);

const sign = ([slug, art, name], i) => {
  const t = texts[slug], [first, second] = sentences(t.general, 2), love = sentences(t.love, 1)[0], work = sentences(t.work, 1)[0];
  const size = (first + second + love + work).length > 330 ? 34 : 37; // a wordy day is set a little smaller
  return page(`.band{position:absolute;inset:0 0 auto;height:330px;background:${BANDS[i % 4]}}
.art{position:absolute;top:70px;left:80px;width:400px;height:400px;border-radius:50%;box-shadow:0 0 0 12px #fdf3e7}
.head{position:absolute;left:530px;top:0;height:330px;display:flex;flex-direction:column;justify-content:center;color:${i % 4 === 2 ? "#1c1615" : "#fff"}}
h1{font-size:${name.length > 9 ? 84 : 96}px;white-space:nowrap}.range{font-size:34px;font-weight:600;margin-top:6px;white-space:nowrap}
.date{position:absolute;left:530px;top:370px;font-size:36px;font-weight:600;color:#a81d12}
main{position:absolute;inset:495px 80px 138px;display:flex;flex-direction:column;justify-content:space-evenly}
.lead{font-size:50px;font-weight:700;line-height:1.24;text-wrap:balance}.more{font-size:${size}px;line-height:1.36;margin-top:16px}
.part{font-size:${size}px;line-height:1.36;border-top:3px solid #1c161522;padding-top:22px}.part b{color:#a81d12;display:block;font-size:34px}
.logo{position:absolute;inset-inline:0;bottom:54px}`,
`<div class="band"></div><img class="art" src="${artUrl(false, art)}"><div class="head"><h1>${name}</h1><div class="range">${DATES[i]}</div></div><div class="date">${date}</div>
<main><div><div class="lead">${first}</div><div class="more">${second}</div></div>
<div class="part"><b>Love</b>${love}</div><div class="part"><b>Work and money</b>${work}</div></main><div class="logo">${logo}</div>`);
};

const about = page(`${red}
.logo{margin-top:100px}.logo svg{height:120px}.logo path{fill:#fff}
h1{font-size:62px;margin:44px 90px 0;text-wrap:balance}
ul{list-style:none;padding:0;margin:52px 110px 0;text-align:left;display:grid;gap:26px}
li{display:flex;align-items:center;gap:36px;font-size:40px;line-height:1.25}li img{width:138px;height:138px;border-radius:50%;box-shadow:0 0 0 5px #fdf3e7}li b{display:block;font-size:44px}
p{position:absolute;inset-inline:0;bottom:64px;font-size:46px;font-weight:700}p small{font-size:32px;font-weight:500;color:#fad9bd;display:block;margin-top:6px}`,
`<div class="logo">${white}</div><h1>Tarot, coffee cup readings and astrology by Mien</h1><ul>${[
  ["horoscope", "Your full horoscope", "Every sign, every day, free"],
  ["tarot", "Free tarot", "Draw your cards on the site"],
  ["dream", "Dream meanings", "Look up what you dreamed"],
  ["psychic", "Personal readings", "Ask Mien your own question"],
].map(([pic, a, b]) => `<li><img src="${medallion(pic)}"><div><b>${a}</b>${b}</div></li>`).join("")}</ul><p>wizyclub.com<small>18+</small></p>`);

const out = `social/carousel/${day}`;
for (let n = 0; n < 4; n++) {
  const signs = SIGNS.slice(n * 3, n * 3 + 3), folder = `${out}/${n + 1}-${signs.map(([slug]) => slug).join("-")}`;
  await mkdir(folder, { recursive: true });
  const pages = [["cover", cover(signs)], ...signs.map((s, i) => [s[0], sign(s, n * 3 + i)]), ["wizyclub", about]];
  await draw(pages.map(([name, html], i) => ({ name: `${i + 1}-${name}`, html })), folder, 1080, 1350);
}
console.log(`4 carousels of 5 pages → ${out}`);
