// Pinterest pins that show everything in one picture (#79), 1000 × 1500, in English: the twelve signs side by side and
// the deck at a glance, one a day from the day given. Their words come from the site's own texts (guides/en.json), the
// yes or no from src/data/tarot.ts. Same use as make-pins.mjs:
//   CHROME=<chrome-headless-shell> node scripts/make-lists.mjs 2026-12-30 → social/pinterest/lists/*.jpg, lists.csv
import { mkdir, readFile } from "node:fs/promises";
import { SIGNS, artUrl, cardUrl, dayAfter, draw, faces, family, logo, writePins } from "./lib/social.mjs";

const start = process.argv[2];
if (!/^\d{4}-\d\d-\d\d$/.test(start ?? "")) throw new Error("the first day, YYYY-MM-DD, is missing");
const HOUR = "16:00"; // UTC, between the times of the first pins

// slug, title, the twelve lines (Aries to Pisces)
const LISTS = [
  ["worst-habit", "The worst habit of every zodiac sign", ["Starts it, never finishes it", "Won’t budge, even when it’s wrong", "Changes its story", "Makes you guess what’s wrong", "Needs constant applause", "Keeps a list of your mistakes", "Says “I’m fine” for six weeks", "Tests your loyalty", "Promises, then forgets", "Puts work before you", "Debates your feelings", "Has an excuse for everything"]],
  ["shows-love", "How every zodiac sign shows love", ["Makes the first move", "Remembers how you like coffee", "Sends what only you find funny", "Shows up when things get ugly", "Brags about you to everyone", "Fixes it before you notice", "Makes a Tuesday feel like a date", "Stays loyal when nobody is watching", "Takes you along", "Keeps its promises", "Becomes your best friend first", "Hears what you don’t say"]],
  ["why-it-leaves", "Why every zodiac sign leaves", ["Fighting is all that’s left", "A betrayal it can’t forget", "Every talk is the same old argument", "Home stopped feeling safe", "Admiration turned into contempt", "One broken promise too many", "It turned openly hostile", "You betrayed it on purpose", "It feels watched", "It lost respect for you", "Closeness became supervision", "Leaving is easier than explaining"]],
  ["person-you-know", "Every zodiac sign as someone you know", ["The one who volunteers first", "The one with the good food", "The one with three more stories", "The one who remembers everything", "The one who makes an entrance", "The one who spots the mistake", "The one who stops the fight", "The one who noticed", "The one who asks the rude question", "The one with a ten-year plan", "The one who asks why", "The one who knows you’re not fine"]],
  ["with-money", "Every zodiac sign with money", ["Blows the bonus before the bills", "Saves up, then buys the good one", "Forgets its own subscriptions", "Lends to family, never sees it again", "Overspends to look prosperous", "Compares prices for an hour", "Overpays rather than look cheap", "Won’t tell you what it has", "Buys the ticket, then checks the cost", "Saves for one big status buy", "Skips the brand, funds the hobby", "Leaves the bill unopened"]],
  ["best-at", "What every zodiac sign does best", ["Starting from scratch", "Keeping its word", "Talking to strangers", "Remembering what matters", "Making you feel important", "Catching the costly mistake", "Finding fair terms", "Keeping a secret", "Finding it funny", "Finishing the hard job", "Thinking of it first", "Listening without judging"]],
];
const names = SIGNS.map(([, , name]) => name);
// Easy: the two signs of the same element (a trine); hard: the two a quarter of the circle away (a square).
LISTS.push(["easy-and-hard-love", "Easy love and hard love for every sign", names.map((_, i) => { const at = (d) => names[(i + d) % 12]; return `<b class="yes">Easy</b> ${at(4)}, ${at(8)}<br><b class="no">Hard</b> ${at(3)}, ${at(9)}`; })]);

const tarotTs = await readFile("src/data/tarot.ts", "utf8");
const answers = tarotTs.slice(tarotTs.indexOf("export const YES_NO")).match(/= (\{[\s\S]*?\n\});/)[1].replaceAll(" as TarotAnswer", "");
const YES_NO = new Function(`return ${answers}`)();
const MAJORS = ["The Fool", "The Magician", "The High Priestess", "The Empress", "The Emperor", "The Hierophant", "The Lovers", "The Chariot", "Strength", "The Hermit", "Wheel of Fortune", "Justice", "The Hanged Man", "Death", "Temperance", "The Devil", "The Tower", "The Star", "The Moon", "The Sun", "Judgement", "The World"];
const GLANCE = ["A first step, with a drop", "You have what you need", "Something is still hidden", "What you cared for grows", "Rules, and who makes them", "Support, with conditions", "A choice two people make", "Win by staying on course", "Steady beats forceful", "Step back, see the facts", "Luck turns your way", "The facts decide", "Pushing gets you nowhere", "It’s over as you knew it", "Give a little on both sides", "A reward with a hold on you", "A sudden break", "The worst is behind you", "You don’t have the full story", "A clear win", "The decision is due", "Finished, and rewarded"];
const RANKS = ["Ace", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Page", "Knight", "Queen", "King"];
const word = { yes: "Yes", no: "No", maybe: "Maybe" };
const crop = (n) => `<i class="crop" style="background-image:url('${cardUrl(n)}')"></i>`;

const majors = `<div class="two">${MAJORS.map((m, n) => `<div class="mini">${crop(n)}<div><b>${m}</b><span>${GLANCE[n]}</span></div></div>`).join("")}</div>`;
const majorsYesNo = `<div class="groups">${["yes", "maybe", "no"].map((a) => { const of = MAJORS.map((m, n) => [m, n]).filter(([, n]) => YES_NO[n] === a); return `<section><h2 class="${a}">${word[a]}</h2><div class="faces">${of.map(([m, n]) => `<div>${crop(n)}<b>${m}</b></div>`).join("")}</div></section>`; }).join("")}</div>`;
const minorsYesNo = `<table><tr><th></th>${["Wands", "Cups", "Swords", "Pentacles"].map((s, i) => `<th>${crop(22 + i * 14)}${s}</th>`).join("")}</tr>${RANKS.map((r, i) => `<tr><th>${r}</th>${[0, 1, 2, 3].map((s) => { const a = YES_NO[22 + s * 14 + i]; return `<td class="${a}">${word[a]}</td>`; }).join("")}</tr>`).join("")}</table>`;
const big = (n, name, line) => `<div class="big">${crop(n)}<div><b>${name}</b><span>${line}</span></div></div>`;
const suits = `<div class="col">${[[22, "Wands", "Work, drive and temper. What you start, and whether you finish it."], [36, "Cups", "Love, family and feelings. Who cares, and who only says so."], [50, "Swords", "Truth, conflict and decisions. The conversation nobody wants."], [64, "Pentacles", "Money, work and home. What it costs and what it pays."]].map((s) => big(...s)).join("")}</div>`;
const love = `<div class="groups love">${[["yes", "Good news", [[6, "The Lovers", "Mutual, and chosen"], [37, "Two of Cups", "Both want the same"], [45, "Ten of Cups", "A home that works"], [25, "Four of Wands", "Something to celebrate"], [19, "The Sun", "Love is returned"], [47, "Knight of Cups", "An offer from the heart"]]], ["no", "Hard news", [[52, "Three of Swords", "Heartbreak"], [16, "The Tower", "A sudden break-up"], [40, "Five of Cups", "Looking at the loss"], [15, "The Devil", "Attraction with control"], [43, "Eight of Cups", "Someone walks away"], [13, "Death", "It’s over as you knew it"]]]].map(([a, h, cards]) => `<section><h2 class="${a}">${h}</h2><div class="faces">${cards.map(([n, m, l]) => `<div>${crop(n)}<b>${m}</b><span>${l}</span></div>`).join("")}</div></section>`).join("")}</div>`;

const TAROT = [
  ["major-arcana-meanings", "All 22 Major Arcana in one line", majors, "Major Arcana Meanings: All 22 Tarot Cards in One Line Each", "Every Major Arcana card in one plain line, from The Fool to The World. Save it for your next reading, and open any card for its full meaning, upright and reversed.", "major arcana, tarot card meanings, tarot cheat sheet, tarot for beginners, tarot cards list"],
  ["major-arcana-yes-or-no", "Yes or no: the Major Arcana", majorsYesNo, "Yes or No Tarot: What Every Major Arcana Card Answers", "Which Major Arcana cards are a yes, which are a no and which are not clear, for a card that falls upright. A reversed card is usually read as a no.", "yes or no tarot, tarot yes or no cards, major arcana, tarot cheat sheet, tarot card meanings"],
  ["minor-arcana-yes-or-no", "Yes or no: the 56 Minor Arcana", minorsYesNo, "Yes or No Tarot: All 56 Minor Arcana Cards in One Chart", "Wands, Cups, Swords and Pentacles, ace to king: what each card answers when it falls upright. A reversed card is usually read as a no. Save the chart for your next reading.", "yes or no tarot, minor arcana, tarot yes or no chart, tarot cheat sheet, wands cups swords pentacles"],
  ["four-suits", "The four tarot suits", suits, "The Four Tarot Suits: What Wands, Cups, Swords and Pentacles Mean", "Four suits, four parts of life. Know the suit and you know what a card is talking about before you learn all 78.", "tarot suits, tarot for beginners, minor arcana, wands cups swords pentacles, learn tarot"],
  ["love-cards", "Tarot cards in a love reading", love, "Best and Hardest Tarot Cards in a Love Reading", "Six cards you want to see in a love reading, and six you don’t. Open any card for its full love meaning, upright and reversed.", "tarot love reading, love tarot cards, tarot love meanings, the lovers tarot, three of swords"],
];

const page = (title, body) => `<!doctype html><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box;margin:0}
body{width:1000px;height:1500px;background:#fad9bd;color:#1c1615;font-family:${family};padding:44px 56px 0;display:flex;flex-direction:column}
h1{font-size:74px;line-height:1.1;font-weight:700;font-variation-settings:"FLAR" 100;text-align:center;text-wrap:balance;margin-bottom:26px}
main{flex:1;display:grid;min-height:0}
.logo{text-align:center;padding:16px 0 26px;line-height:0}.logo svg{height:58px;width:auto}.logo path{stroke:none}
.yes{color:#1d6b5f}.no{color:#a81d12}.maybe{color:#8a5a00}
.signs{display:grid;grid-template-rows:repeat(12,1fr)}
.sign{display:flex;align-items:center;gap:26px;border-top:2px solid #1c161518}.sign:first-child{border:0}
.sign img{width:80px;height:80px;border-radius:50%}
.sign>b{width:210px;font-size:37px}.sign span{flex:1;font-size:33px;line-height:1.2;font-weight:500}.sign span b{display:inline-block;width:86px}.pairs .sign span{font-size:32px}
.crop{display:block;background-size:cover;background-position:top;border-radius:14px;flex:none}
.two{display:grid;grid-template:repeat(11,1fr)/1fr 1fr;grid-auto-flow:column;gap:0 24px}
.mini{display:flex;align-items:center;gap:16px}.mini .crop{width:82px;height:92px}.mini b{display:block;font-size:31px;line-height:1.15}.mini span{font-size:25px;line-height:1.2;font-weight:500;display:block}
.groups{display:flex;flex-direction:column;justify-content:space-evenly}
h2{font-size:50px;line-height:1.2;text-align:center;margin-bottom:12px}
.faces{display:flex;flex-wrap:wrap;justify-content:center;gap:12px 14px}.faces>div{width:136px;text-align:center}.faces .crop{height:126px;margin-bottom:6px}.faces b{display:block;font-size:22px;line-height:1.15}
.love .faces{gap:14px 20px}.love .faces>div{width:280px}.love .crop{width:168px;height:158px;margin-inline:auto}.love b{font-size:32px}.love .faces span{font-size:25px;font-weight:500}
table{border-collapse:collapse;width:100%;height:100%;font-size:36px;text-align:center;font-weight:600}th{font-weight:700}tr>th:first-child{text-align:left}tr+tr{border-top:2px solid #1c161518}tr:first-child th{font-size:33px;padding-bottom:8px}table .crop{width:110px;height:120px;margin:0 auto 6px}
.col{display:grid;grid-template-rows:repeat(4,1fr);gap:26px}.big{display:flex;align-items:center;gap:40px}.big .crop{width:270px;height:270px;border-radius:26px}.big b{display:block;font-size:58px;line-height:1.2}.big span{font-size:37px;line-height:1.3;font-weight:500;display:block}
</style><h1>${title}</h1><main>${body}</main><div class="logo">${logo}</div>`;
const signs = (slug, lines) => `<div class="signs ${slug === "easy-and-hard-love" ? "pairs" : ""}">${SIGNS.map(([, art, name], i) => `<div class="sign"><img src="${artUrl(false, art)}"><b>${name}</b><span>${lines[i]}</span></div>`).join("")}</div>`;

const OUT = "social/pinterest/lists";
await mkdir(OUT, { recursive: true });
await draw([...LISTS.map(([slug, title, lines]) => ({ name: slug, html: page(title, signs(slug, lines)) })), ...TAROT.map(([slug, title, body]) => ({ name: slug, html: page(title, body) }))], OUT, 1000, 1500);

const link = (path, slug) => `https://wizyclub.com/en/${path}/?utm_source=pinterest&utm_medium=pin&utm_campaign=${slug}`;
const caps = (s) => s.replace(/(^| )([a-z])(?!(?:nd|f|or|he)\b)/g, (_, a, b) => a + b.toUpperCase());
const pins = [
  ...LISTS.map(([slug, title, lines]) => ({
    slug, title: `${caps(title)}: Aries to Pisces`, board: "Zodiac Signs", link: link("horoscope", slug),
    description: slug === "easy-and-hard-love"
      ? "Who each sign gets on with easily and who takes work, by the old rule: signs of the same element are easy, signs a quarter of the circle apart are hard. Find yours, then send it to them."
      : `Aries: ${lines[0].toLowerCase()}. Leo: ${lines[4].toLowerCase()}. Scorpio: ${lines[7].toLowerCase()}. Find yours, then read your sign’s full profile and today’s horoscope.`,
    keywords: slug === "easy-and-hard-love" ? "zodiac signs compatibility, zodiac couples, zodiac signs in love, astrology, zodiac ships" : "zodiac signs, zodiac signs personality, zodiac signs funny, astrology, horoscope signs",
  })),
  ...TAROT.map(([slug, , , title, description, keywords]) => ({ slug, title, description, keywords, board: "Tarot Card Meanings", link: link("tarot-cards", slug) })),
];
// a sign list and a tarot one by turns, while both last
const ORDER = ["worst-habit", "major-arcana-yes-or-no", "easy-and-hard-love", "major-arcana-meanings", "shows-love", "love-cards", "why-it-leaves", "minor-arcana-yes-or-no", "person-you-know", "four-suits", "with-money", "best-at"];
if (ORDER.length !== pins.length) throw new Error("ORDER must name every pin once");
await writePins("social/pinterest/lists.csv", ORDER.map((slug, i) => ({ ...pins.find((p) => p.slug === slug), picture: `${OUT}/${slug}.jpg`, date: `${dayAfter(start, i)}T${HOUR}:00` })));
console.log(`${pins.length} lists`);
