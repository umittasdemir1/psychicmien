/**
 * The source of the guide pages that does not change with the language: tarot card slugs, zodiac facts, the quiz's
 * weights, and the English words of those pages, which scripts/write-guides.ts translates into
 * src/data/guides/{lang}.json. Plain TypeScript (no Astro or Vite imports): the script runs it in Node.
 */

/** The 22 Major Arcana by number, as they appear in addresses (/{lang}/tarot-cards/the-fool/). */
const MAJOR_SLUGS = [
  "the-fool", "the-magician", "the-high-priestess", "the-empress", "the-emperor", "the-hierophant", "the-lovers",
  "the-chariot", "strength", "the-hermit", "wheel-of-fortune", "justice", "the-hanged-man", "death", "temperance",
  "the-devil", "the-tower", "the-star", "the-moon", "the-sun", "judgement", "the-world",
] as const;

/** The Minor Arcana go on from there: 22 Ace of Wands … 35 King of Wands, then Cups, Swords and Pentacles (… 77). */
export const SUITS = ["wands", "cups", "swords", "pentacles"] as const;
export const RANKS = ["ace", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "page", "knight", "queen", "king"] as const;
export type Suit = (typeof SUITS)[number];
export type Rank = (typeof RANKS)[number];
export type TarotSlug = (typeof MAJOR_SLUGS)[number] | `${Rank}-of-${Suit}`;

/** All 78 cards by number, as they appear in addresses. */
export const TAROT_SLUGS: readonly TarotSlug[] = [...MAJOR_SLUGS, ...SUITS.flatMap((s) => RANKS.map((r) => `${r}-of-${s}` as const))];

/** The Major Arcana's English names and keywords, for the writing script (the site takes them from src/data/tarot.ts). */
export const TAROT_EN: [string, string][] = [
  ["The Fool", "new start, trust, freedom"], ["The Magician", "willpower, skill, action"], ["The High Priestess", "intuition, secrets, inner voice"],
  ["The Empress", "abundance, care, creativity"], ["The Emperor", "structure, stability, authority"], ["The Hierophant", "tradition, guidance, belief"],
  ["The Lovers", "love, choice, union"], ["The Chariot", "drive, victory, direction"], ["Strength", "courage, patience, gentleness"],
  ["The Hermit", "solitude, reflection, wisdom"], ["Wheel of Fortune", "change, cycles, luck"], ["Justice", "fairness, truth, balance"],
  ["The Hanged Man", "pause, surrender, new view"], ["Death", "ending, transformation, renewal"], ["Temperance", "balance, moderation, healing"],
  ["The Devil", "attachment, temptation, shadow"], ["The Tower", "upheaval, sudden change, revelation"], ["The Star", "hope, healing, faith"],
  ["The Moon", "illusion, dreams, uncertainty"], ["The Sun", "joy, success, warmth"], ["Judgement", "awakening, reckoning, calling"],
  ["The World", "completion, wholeness, fulfilment"],
];

export type Element = "fire" | "earth" | "air" | "water";
export type Modality = "cardinal" | "fixed" | "mutable";
export type Planet = "mars" | "venus" | "mercury" | "moon" | "sun" | "pluto" | "jupiter" | "saturn" | "uranus" | "neptune";

/** Each sign's element, modality, ruling planet (modern) and the signs it is traditionally said to get on with best. */
export const ZODIAC_FACTS: Record<string, { element: Element; modality: Modality; planet: Planet; matches: string[] }> = {
  aries: { element: "fire", modality: "cardinal", planet: "mars", matches: ["leo", "sagittarius", "gemini"] },
  taurus: { element: "earth", modality: "fixed", planet: "venus", matches: ["virgo", "capricorn", "cancer"] },
  gemini: { element: "air", modality: "mutable", planet: "mercury", matches: ["libra", "aquarius", "aries"] },
  cancer: { element: "water", modality: "cardinal", planet: "moon", matches: ["scorpio", "pisces", "taurus"] },
  leo: { element: "fire", modality: "fixed", planet: "sun", matches: ["aries", "sagittarius", "libra"] },
  virgo: { element: "earth", modality: "mutable", planet: "mercury", matches: ["taurus", "capricorn", "cancer"] },
  libra: { element: "air", modality: "cardinal", planet: "venus", matches: ["gemini", "aquarius", "leo"] },
  scorpio: { element: "water", modality: "fixed", planet: "pluto", matches: ["cancer", "pisces", "capricorn"] },
  sagittarius: { element: "fire", modality: "mutable", planet: "jupiter", matches: ["aries", "leo", "aquarius"] },
  capricorn: { element: "earth", modality: "cardinal", planet: "saturn", matches: ["taurus", "virgo", "scorpio"] },
  aquarius: { element: "air", modality: "fixed", planet: "uranus", matches: ["gemini", "libra", "sagittarius"] },
  pisces: { element: "water", modality: "mutable", planet: "neptune", matches: ["cancer", "scorpio", "taurus"] },
};

/** The quiz: each answer adds points to reading types; the most points wins (ties: the order of the site's types). */
export const QUIZ_WEIGHTS: Record<string, Record<string, number>> = {
  love: { love: 3, soulmate: 1 },
  soulmate: { soulmate: 3, love: 1 },
  work: { career: 3, timing: 1 },
  decision: { yesno: 2, tarot: 1 },
  dream: { dream: 4 },
  path: { akashic: 3, psychic: 1 },
  yesno: { yesno: 3 },
  when: { timing: 3 },
  picture: { tarot: 2, psychic: 1 },
  guidance: { blind: 3 },
  cards: { tarot: 2 },
  intuition: { psychic: 2, blind: 1 },
  coffee: { coffee: 4 },
  any: { psychic: 1 },
};

export const QUIZ_EN = {
  questions: [
    {
      q: "What is on your mind the most right now?",
      answers: [
        { id: "love", text: "Someone I love, or a relationship" },
        { id: "soulmate", text: "Whether I will meet the right person" },
        { id: "work", text: "Work, money or a big step" },
        { id: "decision", text: "A decision I have to make" },
        { id: "dream", text: "A dream that stays with me" },
        { id: "path", text: "Who I am and where my life is going" },
      ],
    },
    {
      q: "What kind of answer would help you most?",
      answers: [
        { id: "yesno", text: "A clear yes or no" },
        { id: "when", text: "When something is likely to happen" },
        { id: "picture", text: "The whole picture, in detail" },
        { id: "guidance", text: "Gentle guidance, without explaining much" },
      ],
    },
    {
      q: "Which way of reading draws you?",
      answers: [
        { id: "cards", text: "Tarot cards" },
        { id: "intuition", text: "Pure intuition" },
        { id: "coffee", text: "A Turkish coffee cup" },
        { id: "any", text: "Any, let the reader choose" },
      ],
    },
  ],
  results: {
    love: "You are thinking about a person and what lies between you. A love reading looks at their feelings, the bond and where it is heading.",
    soulmate: "You are asking about the right person and when the paths may meet. A soulmate reading looks at the love that is meant to find you.",
    career: "Work and money are on your mind. A career reading looks at your next step, the timing and what helps you move forward.",
    tarot: "You want the full picture. A tarot reading lays out the cards around your question and explains each one for you.",
    blind: "You would rather not explain much. A blind reading needs only your name and a few basic details, no questions, and tells you what the cards bring forward.",
    psychic: "You trust intuition. A psychic reading follows what Mien senses about you and your question, in plain words.",
    yesno: "You want a clear answer. A yes or no reading answers one question directly, with the reason behind it.",
    timing: "You want to know when. A timing reading looks at the months ahead and when change is most likely to come.",
    dream: "A dream keeps coming back to you. A dream interpretation explains its symbols and what they may be telling you.",
    akashic: "You are asking about your path and your soul. An Akashic Records reading looks at your patterns, lessons and purpose.",
    coffee: "The coffee cup calls you. In a Turkish coffee reading Mien brews and drinks the coffee for you, then reads the shapes in the cup, the old way.",
  } as Record<string, string>,
};

/** The words of the guide pages, in English. */
export const GUIDE_UI_EN = {
  guides: "Guides",
  // tarot card meanings
  tarotTitle: "Tarot Card Meanings",
  tarotLead: "All 78 cards of our own illustrated deck: what each one means upright and reversed, in love, at work and as a yes or no.",
  tarotSeoTitle: "Tarot Card Meanings: All 78 Cards, Illustrated",
  tarotSeoDescription: "What each of the 78 tarot cards means upright and reversed, in love, in work and money, and as a yes or no answer. Illustrated, plain and free.",
  major: "Major Arcana",
  majorText: "The big turning points and lessons of a life.",
  wands: "Wands",
  wandsText: "Energy, ideas and the will to act.",
  cups: "Cups",
  cupsText: "Feelings, love and relationships.",
  swords: "Swords",
  swordsText: "Thoughts, words and hard decisions.",
  pentacles: "Pentacles",
  pentaclesText: "Work, money and everyday life.",
  cardSeoTitle: "{card} Tarot Card Meaning: Upright, Reversed, Love",
  keywords: "Keywords",
  upright: "Upright",
  reversed: "Reversed",
  love: "In love",
  career: "Work and money",
  yesNo: "As a yes or no",
  yes: "Yes",
  no: "No",
  maybe: "Not yet clear",
  yesText: "In a yes or no reading, {card} leans towards yes.",
  noText: "In a yes or no reading, {card} leans towards no.",
  maybeText: "In a yes or no reading, {card} says the answer is not clear yet.",
  reversedNoText: "When it comes reversed, the answer is read as no.",
  advice: "The card's advice",
  prevCard: "Previous card",
  nextCard: "Next card",
  allCards: "All cards",
  tarotCtaTitle: "Ask the cards your own question",
  tarotCtaText: "Draw three free cards for your past, present and future, or have Mien lay out a full spread for you.",
  tarotCtaFree: "Free tarot reading",
  tarotCtaReadings: "Tarot readings",
  // zodiac profile
  about: "About {sign}",
  element: "Element",
  modality: "Quality",
  planet: "Ruling planet",
  strengths: "Strengths",
  challenges: "Challenges",
  inLove: "{sign} in love",
  atWork: "{sign} at work",
  matches: "Best matches",
  fire: "Fire", earth: "Earth", air: "Air", water: "Water",
  cardinal: "Cardinal", fixed: "Fixed", mutable: "Mutable",
  mars: "Mars", venus: "Venus", mercury: "Mercury", moon: "Moon", sun: "Sun", pluto: "Pluto", jupiter: "Jupiter",
  saturn: "Saturn", uranus: "Uranus", neptune: "Neptune",
  // Turkish coffee
  coffeeTitle: "Turkish Coffee Reading",
  coffeeLead: "How the cup is prepared, how it is read, and what the shapes in it are said to mean.",
  coffeeSeoTitle: "Turkish Coffee Reading: How to Read a Coffee Cup",
  coffeeSeoDescription: "A plain guide to Turkish coffee cup reading: making the coffee, turning the cup, reading the rim, the bottom and the saucer, and the common symbols.",
  prepareTitle: "Preparing the cup",
  readTitle: "Reading the cup",
  tipsTitle: "Good to know",
  symbolsTitle: "Coffee Cup Symbols",
  symbolsLead: "The shapes readers meet most often in a coffee cup and what they are traditionally read as.",
  symbolsSeoTitle: "Turkish Coffee Cup Symbols and Their Meanings",
  symbolsSeoDescription: "A dictionary of common Turkish coffee cup symbols, from birds and fish to roads, rings and hearts, and what each one is traditionally read as.",
  symbolsFind: "Find a symbol",
  symbolsNone: "No symbol by that name. Try another word.",
  symbolsAll: "See all {n} symbols",
  coffeeCtaTitle: "Have Mien read your cup",
  coffeeCtaText: "Mien brews and drinks the coffee for you, reads the shapes in the cup and writes to you what they suggest about your questions.",
  coffeeCtaButton: "Coffee cup reading",
  // quiz
  quizTitle: "Which Reading Is Right for You?",
  quizLead: "Three short questions, and we suggest the reading that fits what is on your mind.",
  quizSeoTitle: "Which Reading Is Right for You? A Short Quiz",
  quizSeoDescription: "Answer three short questions about what is on your mind and find the tarot, psychic, love or coffee reading that fits you best.",
  quizStart: "Start",
  quizStep: "Question {n} of {total}",
  quizBack: "Back",
  quizAgain: "Start again",
  quizResult: "Your reading",
  quizAlso: "Also good for you",
  quizSee: "See the readings",
} as const;
