/**
 * What does not change with the language on the astrology pages beside the daily horoscope (2026-12-29): the rising sign, the
 * twelve signs' compatibility and the gift ideas; and their page words in English. The texts are in
 * src/data/sign-guides/{lang}.json, written by Claude and edited by hand.
 */
import { SIGN_SLUGS, type SignSlug } from "./zodiac.ts";

/** The pages' addresses under /{lang}/. */
export const SIGN_PAGES = { rising: "rising-sign", match: "zodiac-compatibility", gifts: "zodiac-gifts" } as const;

/**
 * How two signs stand to each other, by how many signs lie between them: the aspects of common astrology (same sign, semisextile,
 * sextile, square, trine, quincunx, opposition), never our own idea and never a made-up percentage.
 */
export const ASPECTS = ["same", "semisextile", "sextile", "square", "trine", "quincunx", "opposite"] as const;
export type Aspect = (typeof ASPECTS)[number];
export function aspectOf(a: SignSlug, b: SignSlug): Aspect {
  const apart = Math.abs(SIGN_SLUGS.indexOf(a) - SIGN_SLUGS.indexOf(b));
  return ASPECTS[Math.min(apart, 12 - apart)]!;
}

/** The 78 pairs, each once, the earlier sign of the zodiac first: "aries-leo" is also Leo and Aries. */
export const PAIRS: [SignSlug, SignSlug][] = SIGN_SLUGS.flatMap((a, i) => SIGN_SLUGS.slice(i).map((b): [SignSlug, SignSlug] => [a, b]));
export const pairSlug = (a: SignSlug, b: SignSlug) => (SIGN_SLUGS.indexOf(a) <= SIGN_SLUGS.indexOf(b) ? `${a}-${b}` : `${b}-${a}`);

export const SIGN_GUIDES_UI_EN = {
  tabDaily: "Daily horoscope",
  tabRising: "Rising sign",
  tabMatch: "Compatibility",
  tabGifts: "Gift ideas",

  risingTitle: "Rising Sign Calculator",
  risingLead: "Enter your date, time and place of birth to find your rising sign.",
  risingSeoTitle: "Rising Sign Calculator: Find Your Ascendant",
  risingSeoDescription: "Find your rising sign from your date, time and place of birth, free, and read what each of the twelve ascendants says about you.",
  birthDate: "Date of birth",
  day: "Day",
  month: "Month",
  year: "Year",
  birthTime: "Time of birth",
  hour: "Hour",
  minute: "Minute",
  timeHint: "24-hour clock, the time on the clock where you were born.",
  birthPlace: "Place of birth",
  placeFind: "Type a city",
  placeHint: "If your town is not on the list, choose the nearest larger city.",
  placeNone: "No city found. Try the nearest larger one.",
  calculate: "Find my rising sign",
  errDate: "Check the date of birth.",
  errTime: "Check the time of birth.",
  errPlace: "Choose the city from the list.",
  errLoad: "The list of cities did not load. Try again.",
  resultTitle: "Your rising sign is {sign}",
  resultDegree: "Your ascendant is at {degree}° {sign}.",
  resultEdge: "It is right on the border with {sign}. A few minutes change the result, so check the exact time of birth.",
  whatTitle: "What is a rising sign?",
  whatText: "The rising sign, or ascendant, is the sign that was coming up over the eastern horizon at the minute you were born. Your sun sign is who you are at the core; the rising sign is what people meet first: your manner, your look, the way you walk into a room.\n\nIt is also the start of the first house of the birth chart, and the other eleven houses are counted from it. That is why two people born on the same day can live very different lives.",
  whyTitle: "Why are the time and the place needed?",
  whyText: "The rising sign changes about every two hours, and the whole zodiac passes over the horizon in a day. The same minute gives another sign in another city. Without the time of birth the rising sign cannot be known; the birth certificate or the hospital record usually has it.",
  signsRising: "The twelve rising signs",
  signRising: "{sign} rising",
  inLove: "In love",

  matchTitle: "Zodiac Compatibility",
  matchLead: "Choose your sign and theirs to see how the two of you get on.",
  matchSeoTitle: "Zodiac Compatibility: Which Signs Get Along?",
  matchSeoDescription: "Choose two signs and read how they get on in love, friendship and work, and where they clash. All 78 pairs of the zodiac.",
  yourSign: "Your sign",
  theirSign: "Their sign",
  showMatch: "See our compatibility",
  pairTitle: "{a} and {b} Compatibility",
  pairSame: "Two {a}: Compatibility",
  pairSeoTitle: "{a} and {b} Compatibility in Love and Friendship",
  love: "In love",
  friendship: "In friendship",
  work: "At work",
  clash: "Where they clash",
  aspect: "Bond",
  same: "Two of a kind",
  semisextile: "Takes effort",
  sextile: "Good match",
  square: "Hard match",
  trine: "Best match",
  quincunx: "Takes effort",
  opposite: "Opposites attract",
  allPairs: "All pairs",
  howTitle: "How is compatibility worked out?",
  howText: "Astrology looks at how far apart two signs stand in the zodiac. Signs of the same element, four apart, understand each other best; two apart they get on well. Three apart they clash. Six apart they are opposites: strongly drawn to each other, and each has what the other lacks. Next to each other or five apart, they have little in common and must work at it.\n\nThis compares sun signs only. A full reading also looks at the moon, Venus, Mars and the rising signs of both people.",
  otherPairs: "{sign} with the other signs",
  chooseAnother: "Choose another pair",

  giftsTitle: "Gift Ideas by Zodiac Sign",
  giftsLead: "Choose the sign of the person you are buying for.",
  giftsSeoTitle: "Zodiac Gift Guide: What to Give Each Sign",
  giftsSeoDescription: "What to give an Aries, a Taurus or a Pisces: what each sign of the zodiac likes, five gift ideas for each, and what not to buy.",
  giftFor: "A gift for {sign}",
  ideas: "Five ideas",
  avoid: "Do not buy",

  moreTitle: "What do the cards say about it?",
  moreText: "Your sign gives the outline. A personal reading looks at your own question.",
  matchMoreTitle: "Is this the right person for you?",
  matchMoreText: "Signs show how two people get on. A personal love reading looks at the two of you.",
} as const;
