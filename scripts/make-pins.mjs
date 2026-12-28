// Pinterest pins (#13): the 22 major cards and the twelve signs, 1000 × 1500, in English, and the file that uploads
// them all at once (Pinterest → Settings → Import content → Upload .csv), three a day from the day given:
//   npm run build, then: CHROME=<chrome-headless-shell> node scripts/make-pins.mjs 2026-12-29
// → social/pinterest/pins/*.jpg and social/pinterest/pins.csv. Pinterest reads the pictures from this public repo, so
// push them before uploading the file.
import { mkdir, writeFile } from "node:fs/promises";
import { CARDS, SIGNS, artUrl, draw, faces, family, logo } from "./lib/social.mjs";

const start = process.argv[2];
if (!/^\d{4}-\d\d-\d\d$/.test(start ?? "")) throw new Error("CHROME=<browser> node scripts/make-pins.mjs YYYY-MM-DD");
const RAW = "https://raw.githubusercontent.com/umittasdemir1/psychicmien/main/social/pinterest/pins";
const HOURS = ["14:00", "19:00", "23:00"]; // UTC: morning, afternoon and evening in America

// the most looked-up first, a sign after every two cards or so
const FIRST = ["death", "the-lovers", "scorpio", "the-tower", "the-moon", "leo", "the-devil", "the-fool", "pisces", "the-star", "the-high-priestess", "gemini",
  "the-sun", "wheel-of-fortune", "cancer", "the-empress", "the-hermit", "aries", "the-hanged-man", "strength", "virgo", "the-world", "libra", "the-magician",
  "taurus", "judgement", "sagittarius", "temperance", "capricorn", "the-chariot", "aquarius", "the-emperor", "justice", "the-hierophant"];

const html = (card, [, art, name, line]) => {
  const pic = artUrl(card, art);
  return `<!doctype html><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box;margin:0}
body{width:1000px;height:1500px;background:#fad9bd;color:#1c1615;font-family:${family};text-align:center;position:relative}
.pic{position:absolute;${card ? "inset:0;width:1000px;height:1500px" : "left:90px;top:322px;width:820px;height:820px;border-radius:50%;box-shadow:0 22px 60px #0002"}}
.top{position:absolute;inset-inline:70px;top:${card ? 1106 : 62}px}
.kind{font-size:${card ? 34 : 36}px;font-weight:600;color:#a81d12}
h1{display:inline-block;white-space:nowrap;font-size:${card ? 100 : 112}px;line-height:1.15;font-weight:700;font-variation-settings:"FLAR" 100}
p{font-size:41px;line-height:1.32;font-weight:500;text-wrap:balance;${card ? "margin-top:12px;font-size:39px;line-height:1.28" : "position:absolute;inset-inline:80px;top:1240px"}}
.logo{position:absolute;inset-inline:0;top:${card ? 1420 : 1394}px}.logo svg{height:${card ? 58 : 66}px;width:auto}.logo path{stroke:none}
</style><img class="pic" src="${pic}"><div class="top">${card ? `<h1>${name}</h1><div class="kind">Tarot card meaning</div><p>${line}</p>` : `<div class="kind">Zodiac sign</div><h1>${name}</h1>`}</div>
${card ? "" : `<p>${line}</p>`}<div class="logo">${logo}</div>
<script>document.fonts.ready.then(()=>{const h=document.querySelector("h1");for(let s=${card ? 100 : 112};h.offsetWidth>860;s-=2)h.style.fontSize=s+"px"})</script>`;
};

const OUT = "social/pinterest/pins";
await mkdir(OUT, { recursive: true });
const pins = [...CARDS.map((p) => [true, p]), ...SIGNS.map((p) => [false, p])];
if (FIRST.length !== pins.length || pins.some(([, [slug]]) => !FIRST.includes(slug))) throw new Error("FIRST must name every pin once");
await draw(pins.map(([card, pin]) => ({ name: pin[0], html: html(card, pin) })), OUT, 1000, 1500);

const cell = (s) => `"${s.replaceAll('"', '""')}"`;
const rows = FIRST.map((slug, i) => {
  const [card, [, , name, line]] = pins.find(([, p]) => p[0] === slug);
  const day = new Date(Date.parse(start) + Math.floor(i / HOURS.length) * 864e5).toISOString().slice(0, 10);
  const link = `https://wizyclub.com/en/${card ? "tarot-cards" : "horoscope"}/${slug}/?utm_source=pinterest&utm_medium=pin&utm_campaign=${card ? "tarot-cards" : "zodiac-signs"}`;
  return [
    card ? `${name} Tarot Card Meaning: Upright, Reversed, Love, Yes or No` : `${name} Zodiac Sign: Personality, Love, Work and Today’s Horoscope`,
    `${RAW}/${slug}.jpg`,
    card ? "Tarot Card Meanings" : "Zodiac Signs",
    "",
    card
      ? `${line} Read what ${name} means upright and reversed, in love and at work, and whether it is a yes or a no.`
      : `${line} Read the ${name} personality with its strengths and its hard sides, how it loves and works, and today’s ${name} horoscope.`,
    link,
    `${day}T${HOURS[i % HOURS.length]}:00`,
    card ? `${name} tarot, ${name} tarot meaning, tarot card meanings, major arcana, tarot love reading, yes or no tarot` : `${name}, ${name} zodiac, ${name} personality, ${name} horoscope, zodiac signs, astrology`,
  ].map(cell).join(",");
});
await writeFile("social/pinterest/pins.csv", ["Title,Media URL,Pinterest board,Thumbnail,Description,Link,Publish date,Keywords", ...rows].join("\r\n") + "\r\n");
console.log(`${pins.length} pins`);
