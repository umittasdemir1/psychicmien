/**
 * The English words of the dream dictionary's pages (the dreams themselves are in src/data/dreams/). Translated with
 * them by scripts/write-dreams.ts into src/data/dreams/{lang}.json → "ui"; edit both when a word changes.
 */
export const DREAM_UI_EN = {
  title: "Dream Meanings",
  metaTitle: "Dream Meanings: A to Z Dream Dictionary",
  lead: "What your dreams may be telling you, from A to Z: over a thousand dreams, read as reflections of your own life.",
  metaDescription: "A dream dictionary from A to Z: what dreaming of snakes, teeth, water, a wedding or someone who has passed may reflect about your feelings and your life.",
  introTitle: "How to read your own dream",
  intro: "A dream speaks in pictures, and the pictures come from your own life: what you worry about, hope for and have not yet said. The same dream can mean different things to two people, so read a meaning here as a starting point, not a verdict.\n\nNotice the feeling the dream left you with, what was happening in your life the day before, and what in the dream felt most alive. Those three usually point to what it is about.",
  tips: "Write the dream down as soon as you wake, before it fades.|Note the strongest feeling first, then the pictures.|Ask what in your life feels like the dream.|A dream of death or loss usually speaks of change, not of an ending in real life.",
  tipsTitle: "Before you look up a dream",
  searchLabel: "Search dreams",
  searchPlaceholder: "Snake, teeth, water…",
  noResults: "No dream found by that name. Try a simpler word.",
  lettersLabel: "Dreams by letter",
  popularTitle: "Most searched dreams",
  letterTitle: "Dreams starting with {letter}",
  letterMetaTitle: "Dream Meanings: {letter}",
  letterMetaDescription: "What dreams starting with {letter} may mean: {examples} and more, from the WizyClub dream dictionary.",
  casesTitle: "Common versions of this dream",
  questionsTitle: "Ask yourself",
  pageMetaTitle: "{title}: What Does It Mean?",
  pageMetaDescription: "{lead} Also: {cases} and more.",
  relatedTitle: "Related dreams",
  updated: "Updated {date}",
  readMore: "Read more",
  more: "Show more dreams",
  backToDictionary: "Dream dictionary",
  ctaTitle: "Have Mien read your dream",
  ctaText: "Tell Mien your dream in your own words. She reads it with you and writes what it may be saying about your life now.",
  ctaButton: "Dream reading",
} as const;

export type DreamUi = { [K in keyof typeof DREAM_UI_EN]: string };
