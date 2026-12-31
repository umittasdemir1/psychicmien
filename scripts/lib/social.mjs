// What the pictures for our social accounts share (make-pins.mjs, make-lists.mjs, make-next-pins.mjs, make-posts.mjs): the cards and signs with their
// lines, the site's own fonts and logo (from the build in dist/), and drawing a page with the browser in CHROME.
import { execFile } from "node:child_process";
import { readdirSync } from "node:fs";
import { mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";

const run = promisify(execFile);
if (!process.env.CHROME) throw new Error("CHROME=<chrome-headless-shell> is not set");

// slug, picture, name, the line on the pin (from the site's own texts)
export const CARDS = [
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
export const SIGNS = [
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
const css = (await Promise.all([readFile("dist/en/index.html", "utf8"), ...(await readdir("dist/_astro")).filter((f) => f.endsWith(".css")).map((f) => readFile(`dist/_astro/${f}`, "utf8"))])).join("\n");
export const faces = [...new Set(css.match(/@font-face\s*{[^}]*}/g))].join("").replaceAll("/_astro/", `file://${resolve("dist/_astro")}/`).replaceAll("optional", "block");
export const family = css.match(/--font-sans:\s*([^;}]+)/)[1];
export const logo = await readFile("public/images/logo-light.svg", "utf8");

/** The picture of a card or a sign, as an address the browser opens. */
export const artUrl = (card, art) => `file://${resolve(card ? "src/assets/tarot" : "src/assets/signs", art)}${card && art < "22" ? ".png" : ".webp"}`;

/** Draws [{ name, html }] as JPEGs of this size in a folder, three at a time. */
export async function draw(jobs, folder, width, height) {
  const tmp = await mkdtemp(join(tmpdir(), "social-")), queue = [...jobs];
  await Promise.all(Array.from({ length: 3 }, async () => {
    for (let job; (job = queue.shift()); ) {
      const base = join(tmp, job.name);
      await writeFile(`${base}.html`, job.html);
      await run(process.env.CHROME, ["--no-sandbox", "--allow-file-access-from-files", "--hide-scrollbars", `--window-size=${width},${height}`, "--virtual-time-budget=3000", `--screenshot=${base}.png`, `file://${base}.html`]);
      await sharp(`${base}.png`).jpeg({ quality: 88, chromaSubsampling: "4:4:4" }).toFile(`${folder}/${job.name}.jpg`);
    }
  }));
}

const deck = readdirSync("src/assets/tarot");
/** The picture of any of the 78 cards by its number. */
export const cardUrl = (n) => `file://${resolve("src/assets/tarot", deck.find((f) => f.startsWith(`${String(n).padStart(2, "0")}-`)))}`;

const RAW = "https://raw.githubusercontent.com/umittasdemir1/psychicmien/main";
const cell = (s) => `"${s.replaceAll('"', '""')}"`;
/** Writes Pinterest's upload file: [{ title, picture (path in this repo), board, description, link, date, keywords }]. */
export async function writePins(file, pins) {
  for (const p of pins) if (p.title.length > 100 || p.description.length > 500) throw new Error(`too long: ${p.title}`);
  const rows = pins.map((p) => [p.title, `${RAW}/${p.picture}`, p.board, "", p.description, p.link, p.date, p.keywords].map(cell).join(","));
  await writeFile(file, [["Title", "Media URL", "Pinterest board", "Thumbnail", "Description", "Link", "Publish date", "Keywords"].map(cell).join(","), ...rows].join("\r\n") + "\r\n");
}
/** The day this many days after another, YYYY-MM-DD. */
export const dayAfter = (start, days) => new Date(Date.parse(start) + days * 864e5).toISOString().slice(0, 10);
