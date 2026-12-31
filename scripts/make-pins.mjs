// Pinterest pins (#13): the 22 major cards and the twelve signs, 1000 × 1500, in English, and the file that uploads
// them all at once (Pinterest → Settings → Import content → Upload .csv), three a day from the day given:
//   npm run build, then: CHROME=<chrome-headless-shell> node scripts/make-pins.mjs 2026-12-29
// → social/pinterest/pins/*.jpg and social/pinterest/pins.csv. Pinterest reads the pictures from this public repo, so
// push them before uploading the file.
import { mkdir } from "node:fs/promises";
import { onePage } from "./lib/pin-pages.mjs";
import { CARDS, SIGNS, dayAfter, draw, writePins } from "./lib/social.mjs";

const start = process.argv[2];
if (!/^\d{4}-\d\d-\d\d$/.test(start ?? "")) throw new Error("CHROME=<browser> node scripts/make-pins.mjs YYYY-MM-DD");
const HOURS = ["14:00", "19:00", "23:00"]; // UTC: morning, afternoon and evening in America

// the most looked-up first, a sign after every two cards or so
const FIRST = ["death", "the-lovers", "scorpio", "the-tower", "the-moon", "leo", "the-devil", "the-fool", "pisces", "the-star", "the-high-priestess", "gemini",
  "the-sun", "wheel-of-fortune", "cancer", "the-empress", "the-hermit", "aries", "the-hanged-man", "strength", "virgo", "the-world", "libra", "the-magician",
  "taurus", "judgement", "sagittarius", "temperance", "capricorn", "the-chariot", "aquarius", "the-emperor", "justice", "the-hierophant"];

const OUT = "social/pinterest/pins";
await mkdir(OUT, { recursive: true });
const pins = [...CARDS.map((p) => [true, p]), ...SIGNS.map((p) => [false, p])];
if (FIRST.length !== pins.length || pins.some(([, [slug]]) => !FIRST.includes(slug))) throw new Error("FIRST must name every pin once");
await draw(pins.map(([card, pin]) => ({ name: pin[0], html: onePage(card, pin) })), OUT, 1000, 1500);

await writePins("social/pinterest/pins.csv", FIRST.map((slug, i) => {
  const [card, [, , name, line]] = pins.find(([, p]) => p[0] === slug);
  return {
    title: card ? `${name} Tarot Card Meaning: Upright, Reversed, Love, Yes or No` : `${name} Zodiac Sign: Personality, Love, Work and Today’s Horoscope`,
    picture: `${OUT}/${slug}.jpg`,
    board: card ? "Tarot Card Meanings" : "Zodiac Signs",
    description: card
      ? `${line} Read what ${name} means upright and reversed, in love and at work, and whether it is a yes or a no.`
      : `${line} Read the ${name} personality with its strengths and its hard sides, how it loves and works, and today’s ${name} horoscope.`,
    link: `https://wizyclub.com/en/${card ? "tarot-cards" : "horoscope"}/${slug}/?utm_source=pinterest&utm_medium=pin&utm_campaign=${card ? "tarot-cards" : "zodiac-signs"}`,
    date: `${dayAfter(start, Math.floor(i / HOURS.length))}T${HOURS[i % HOURS.length]}:00`,
    keywords: card ? `${name} tarot, ${name} tarot meaning, tarot card meanings, major arcana, tarot love reading, yes or no tarot` : `${name}, ${name} zodiac, ${name} personality, ${name} horoscope, zodiac signs, astrology`,
  };
}));
console.log(`${pins.length} pins`);
