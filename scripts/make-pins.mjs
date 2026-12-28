// Pinterest pins (#13): the 22 major cards and the twelve signs, 1000 × 1500, in English, and the file that uploads
// them all at once (Pinterest → Settings → Import content → Upload .csv), three a day from the day given:
//   npm run build, then: CHROME=<chrome-headless-shell> node scripts/make-pins.mjs 2026-12-29
// → social/pinterest/pins/*.jpg and social/pinterest/pins.csv. Pinterest reads the pictures from this public repo, so
// push them before uploading the file.
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";

const run = promisify(execFile);
const start = process.argv[2];
if (!/^\d{4}-\d\d-\d\d$/.test(start ?? "") || !process.env.CHROME) throw new Error("CHROME=<browser> node scripts/make-pins.mjs YYYY-MM-DD");
const RAW = "https://raw.githubusercontent.com/umittasdemir1/psychicmien/main/social/pinterest/pins";
const HOURS = ["14:00", "19:00", "23:00"]; // UTC: morning, afternoon and evening in America

// slug, picture, name, the line on the pin (from the site's own texts)
const CARDS = [
  ["the-fool", "00-fool", "The Fool", "A fresh start gives you room. Trusting your luck is not a plan."],
  ["the-magician", "01-magician", "The Magician", "You have the skill and the means. Use them instead of talking."],
  ["the-high-priestess", "02-high-priestess", "The High Priestess", "Part of the story is still hidden. Not everything has been said."],
  ["the-empress", "03-empress", "The Empress", "What you’ve put real care into is ready to grow."],
  ["the-emperor", "04-emperor", "The Emperor", "Order returns when someone takes responsibility."],
  ["the-hierophant", "05-hierophant", "The Hierophant", "Support is there, as long as you accept the rules that come with it."],
  ["the-lovers", "06-lovers", "The Lovers", "The attraction is real. It works when both people choose it."],
  ["the-chariot", "07-chariot", "The Chariot", "You can win this. Stay on one course and stop chasing every fight."],
  ["strength", "08-strength", "Strength", "Steady courage gets the better result. Force does not."],
  ["the-hermit", "09-hermit", "The Hermit", "Step away from other people’s advice long enough to see the facts."],
  ["wheel-of-fortune", "10-wheel-of-fortune", "Wheel of Fortune", "Luck is turning in your favor. The opening won’t wait for you."],
  ["justice", "11-justice", "Justice", "The facts decide who gets what. The stronger case wins."],
  ["the-hanged-man", "12-hanged-man", "The Hanged Man", "Pushing harder will get you nowhere. Stop and count the cost."],
  ["death", "13-death", "Death", "It’s over in the form you knew it. What comes next starts with different terms."],
  ["temperance", "14-temperance", "Temperance", "Give a little on both sides. The arrangement can work."],
  ["the-devil", "15-devil", "The Devil", "The price of staying is going up, and someone benefits when you don’t leave."],
  ["the-tower", "16-tower", "The Tower", "The news lands before you have time to prepare. The damage is already real."],
  ["the-star", "17-star", "The Star", "The worst is behind you. Recovery is steady, not sudden."],
  ["the-moon", "18-moon", "The Moon", "You do not have the full story. Don’t act on guesses."],
  ["the-sun", "19-sun", "The Sun", "Yes, this is a win. Love is returned and work pays off."],
  ["judgement", "20-judgement", "Judgement", "The decision has come due, and your past has a say in it."],
  ["the-world", "21-world", "The World", "The work is complete, and the reward is due."],
];
const SIGNS = [
  ["aries", "Aries goes first and thinks about the consequences later."],
  ["taurus", "Steady, affectionate, and stubborn long after it has stopped working."],
  ["gemini", "Quick, curious and hard to pin down."],
  ["cancer", "Remembers who looked after it, and who left it to fend for itself."],
  ["leo", "Generous, proud and hungry to be noticed."],
  ["virgo", "Sees what is wrong before it sees what is impressive."],
  ["libra", "Gets people to agree without making either side look foolish."],
  ["scorpio", "Intense, private and slow to trust. It hears what people leave out."],
  ["sagittarius", "Wants room to go somewhere new and change its mind in public."],
  ["capricorn", "Ambitious, patient and unwilling to count on luck."],
  ["aquarius", "Sees no reason to do it the old way just because everyone agreed."],
  ["pisces", "Picks up on what people feel, even what they try hard not to show."],
].map(([slug, line]) => [slug, `sign-${slug}`, slug[0].toUpperCase() + slug.slice(1), line]);
// the most looked-up first, a sign after every two cards or so
const FIRST = ["death", "the-lovers", "scorpio", "the-tower", "the-moon", "leo", "the-devil", "the-fool", "pisces", "the-star", "the-high-priestess", "gemini",
  "the-sun", "wheel-of-fortune", "cancer", "the-empress", "the-hermit", "aries", "the-hanged-man", "strength", "virgo", "the-world", "libra", "the-magician",
  "taurus", "judgement", "sagittarius", "temperance", "capricorn", "the-chariot", "aquarius", "the-emperor", "justice", "the-hierophant"];

const css = (await Promise.all([readFile("dist/en/index.html", "utf8"), ...(await readdir("dist/_astro")).filter((f) => f.endsWith(".css")).map((f) => readFile(`dist/_astro/${f}`, "utf8"))])).join("\n");
const faces = [...new Set(css.match(/@font-face\s*{[^}]*}/g))].join("").replaceAll("/_astro/", `file://${resolve("dist/_astro")}/`).replaceAll("optional", "block");
const family = css.match(/--font-sans:\s*([^;}]+)/)[1];
const logo = await readFile("public/images/logo-light.svg", "utf8");

const html = (card, [, art, name, line]) => {
  const pic = `file://${resolve(card ? "src/assets/tarot" : "src/assets/signs", art)}${card ? ".png" : ".webp"}`;
  return `<!doctype html><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box;margin:0}
body{width:1000px;height:1500px;background:#fad9bd;color:#1c1615;font-family:${family};text-align:center;position:relative}
.pic{position:absolute;${card ? "inset:0;width:1000px;height:1500px" : "left:90px;top:322px;width:820px;height:820px;border-radius:50%;box-shadow:0 22px 60px #0002"}}
.top{position:absolute;inset-inline:70px;top:${card ? 1097 : 62}px}
.kind{font-size:${card ? 34 : 36}px;font-weight:600;color:#a81d12}
h1{display:inline-block;white-space:nowrap;font-size:${card ? 100 : 112}px;line-height:1.15;font-weight:700;font-variation-settings:"FLAR" 100}
p{font-size:41px;line-height:1.32;font-weight:500;text-wrap:balance;${card ? "margin-top:12px;font-size:39px;line-height:1.28" : "position:absolute;inset-inline:80px;top:1240px"}}
.logo{position:absolute;inset-inline:0;top:${card ? 1414 : 1394}px}.logo svg{height:${card ? 58 : 66}px;width:auto}.logo path{stroke:none}
</style><img class="pic" src="${pic}"><div class="top">${card ? `<h1>${name}</h1><div class="kind">Tarot card meaning</div><p>${line}</p>` : `<div class="kind">Zodiac sign</div><h1>${name}</h1>`}</div>
${card ? "" : `<p>${line}</p>`}<div class="logo">${logo}</div>
<script>document.fonts.ready.then(()=>{const h=document.querySelector("h1");for(let s=${card ? 100 : 112};h.offsetWidth>860;s-=2)h.style.fontSize=s+"px"})</script>`;
};

const OUT = "social/pinterest/pins";
await mkdir(OUT, { recursive: true });
const tmp = await mkdtemp(join(tmpdir(), "pins-"));
const pins = [...CARDS.map((p) => [true, p]), ...SIGNS.map((p) => [false, p])];
if (FIRST.length !== pins.length || pins.some(([, [slug]]) => !FIRST.includes(slug))) throw new Error("FIRST must name every pin once");
const queue = [...pins];
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let job; (job = queue.shift()); ) {
    const [card, pin] = job, base = join(tmp, pin[0]);
    await writeFile(`${base}.html`, html(card, pin));
    await run(process.env.CHROME, ["--no-sandbox", "--allow-file-access-from-files", "--hide-scrollbars", "--window-size=1000,1500", "--virtual-time-budget=3000", `--screenshot=${base}.png`, `file://${base}.html`]);
    await sharp(`${base}.png`).jpeg({ quality: 88, chromaSubsampling: "4:4:4" }).toFile(`${OUT}/${pin[0]}.jpg`);
  }
}));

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
