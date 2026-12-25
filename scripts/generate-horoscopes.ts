/**
 * Writes the horoscopes of today and the two days after it (Türkiye's days) in every site language to src/data/horoscopes/daily.json.
 *
 * Runs in GitHub Actions a few times a day; a day already written is left alone, so a second run costs nothing. One
 * OpenAI request writes the English texts, then one request per other language translates them; then one
 * request a language writes the morning notifications from that language's own texts (10 requests a day). A
 * translation that fails is tried again by the next run; the run fails only when the English texts cannot be produced.
 *
 * Env: OPENAI_API_KEY, OPENAI_MODEL (required, no default), optional OPENAI_EFFORT (reasoning effort).
 * Optional argument --date=YYYY-MM-DD: writes that day again.
 */
import { readFile, writeFile } from "node:fs/promises";
import { VOICE } from "./lib/voice.ts";
import { LOCALES, type Locale } from "../src/i18n/locales.ts";
import { SIGN_NAMES, SIGN_SLUGS, type SignSlug } from "../src/lib/zodiac.ts";

const OUT = new URL("../src/data/horoscopes/daily.json", import.meta.url);
const LANGUAGE_NAMES: Record<Locale, string> = { en: "English", es: "Spanish", tr: "Turkish", ar: "Arabic", ru: "Russian" };

const SYSTEM = `${VOICE}
You write the daily horoscopes, speaking to one person of the sign.
Each horoscope has four parts, each one flowing paragraph:
- "general": 90 to 110 words. The day as a whole: what it is likely to bring and how to meet it.
- "love": 60 to 75 words. Love that day, with something for a reader in a relationship and something for a single one.
- "work": 60 to 75 words. Work and money that day.
- "mood": 45 to 60 words. The reader's mood and energy that day, and what drives it.
Real days differ: some are good, some are hard, most are mixed. Across the twelve signs about a third have a plainly difficult day (a quarrel, money going out, a refusal, a delay, tiredness, someone letting them down), a third a plainly good one, and the rest are mixed; within a sign the four parts need not agree. Never turn a hard day into a good one at the end.
Say what is likely to happen first, then what to do about it. Speak of what matters in life (people, love, money, work, decisions), not of trivia such as playlists, receipts and tidy desks. Each sign is read by thousands: be definite about the kind of thing (a quarrel over money, someone breaking a promise, good news at work, an ex getting in touch), but do not invent a scene with its own backstory, props and minor characters that would fit only one person. The subject of a part, above all of "general", is something nearly everybody has: a partner, an ex, attraction, family, friends, trust, money in general, the job. Never one that few live on a given day: selling or repairing an object, a course, a contest, a membership, a service closing, moving house, an audience for their work. The readers live in many countries and faiths: no holidays, seasons or customs. The parts do not repeat one another, and no two signs open the same way.
Do not mention the website, products, tarot cards or that the text is generated.
Answer with a JSON object only.`;

const PARTS = ["general", "love", "work", "mood"] as const;
type Texts = Partial<Record<SignSlug, Record<(typeof PARTS)[number], string>>>;

function arg(name: string): string | undefined {
  return process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
}

async function ask(instructions: string, input: string): Promise<Record<string, unknown>> {
  const key = process.env.OPENAI_API_KEY?.trim();
  const model = process.env.OPENAI_MODEL?.trim();
  if (!key || !model) throw new Error("OPENAI_API_KEY and OPENAI_MODEL must be set");
  const effort = process.env.OPENAI_EFFORT?.trim();
  const res = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model,
      instructions,
      input,
      text: { format: { type: "json_object" } },
      ...(effort ? { reasoning: { effort } } : {}),
      store: false,
    }),
    signal: AbortSignal.timeout(300_000),
  });
  if (!res.ok) {
    const body = (await res.text().catch(() => "")).replace(/sk-[A-Za-z0-9_-]+/g, "sk-…").slice(0, 300);
    throw new Error(`OpenAI ${res.status}: ${body}`);
  }
  const data = (await res.json()) as { output?: { type?: string; content?: { type?: string; text?: string }[] }[] };
  const text = (data.output ?? [])
    .filter((o) => o.type === "message")
    .flatMap((o) => o.content ?? [])
    .filter((c) => c.type === "output_text")
    .map((c) => c.text ?? "")
    .join("");
  return JSON.parse(text) as Record<string, unknown>;
}

/** Keeps only the 12 sign keys with their four parts; throws when any is missing. */
function complete(raw: Record<string, unknown>, what: string): Texts {
  const out: Texts = {};
  for (const s of SIGN_SLUGS) {
    const v = raw[s] as Record<string, unknown> | undefined;
    out[s] = Object.fromEntries(PARTS.map((p) => {
      const text = v?.[p];
      if (typeof text !== "string" || text.trim().length < 40) throw new Error(`${what}: missing or too short text for ${s}, ${p}`);
      return [p, text.trim()];
    })) as Texts[SignSlug];
  }
  return out;
}

type Pushes = Partial<Record<SignSlug, { title: string; body: string }>>;
interface Day { date: string; generatedAt: string; texts: Partial<Record<Locale, Texts>>; push?: Partial<Record<Locale, Pushes>> }

/** Longest title (after the name) and body, in characters: about what a locked phone shows. */
const TITLE = 40, BODY = 65;
const PUSH_STYLE = (lang: Locale) => `${VOICE}
You write the morning phone notification of the daily horoscope, in ${LANGUAGE_NAMES[lang]}, for a reader of each sign. It is the essence of that sign's text in two short lines, strong enough that the reader opens the text.
- "title": at most ${TITLE - 4} characters. The verdict of the day, as a blow: what happens to the reader. It is shown right after the reader's name and a comma ("Anna, money is leaving you today"), so it goes on from there: begins with a small letter (unless the language always writes that word with a capital), no name, no sign, no full stop at the end. It must be clear by itself.
- "body": at most ${BODY - 8} characters, read in one breath: one short sentence, or two very short ones. The catch, the choice or the warning that makes the reader need the rest. Point at the answer that stands in the text; do not give it away.
- Choose from all four parts, not the first one by habit: whichever holds what touches nearly every reader. In this order: the partner, an ex, someone they like; money coming or going; a quarrel, a lie, jealousy, being left out; the job. Pass over anything only a few readers live today (selling an object, a course, a repair, a contest, a service, moving house): if the general part is about such a thing, take love or money instead.
- The test: someone half awake reads the two lines, knowing nothing of the text, understands them at once and thinks "that is me". No person or thing that needs the text to make sense ("the buyer", "the plan", "the item", "the other side"). The body goes on with the very same subject as the title.
- What the text says only for a single reader or only for a couple must be worded so that it does not sound wrong to the other.
- Say only what the text says. Never promise or hint at anything it does not hold; whoever opens it must find it there. Keep good and bad as they are.
- Everyday spoken ${LANGUAGE_NAMES[lang]}, as a native would say it, never like a translation. Address the reader the same way the text does. Never let the wording assume whether the reader is a man or a woman.${lang === "ar" ? " Plain Modern Standard Arabic, as in the text and in a newspaper; no dialect words at all (no اللي, وش, مو, ما راح, الحين). The masculine address the text uses is fine." : ""}${lang === "ru" ? " In Russian avoid every form that shows it: пишете первым, готов, сам, должен, past tense about the reader in the singular." : ""}${lang === "es" ? " In Spanish avoid adjectives and participles about the reader that show it (listo, cansada, solo)." : ""}
- Whole meaning at first sight: no riddles, no aphorisms. Empty lines that would fit any day ("surprises await you", "a decision is waiting", "read on to find out") are forbidden. No emoji, no exclamation marks, no quotation marks.
- At most three of the titles are questions; the twelve differ in their pattern and do not all contain the word for "today".
The style, as an example only; never reuse these lines: ${lang === "tr"
    ? `{"title":"bir türlü baş başa kalamıyorsun","body":"Yan yana olmak yetmiyor, mesajlaşmak da."}, {"title":"kıskançlık aranıza giriyor","body":"Sorduğun soru, suçlama gibi duyuluyor."}, {"title":"istediğin parayı veriyorlar","body":"Pazarlık yok. Ama senden bir tarih bekliyorlar."}, {"title":"yanlış kişiye arka çıkıyorsun","body":"Öteki tarafı henüz dinlemedin."}`
    : `{"title":"jealousy is coming between you","body":"Your question sounds like an accusation."}, {"title":"they agree to your price","body":"No haggling. But they want a date from you."}, {"title":"you're defending the wrong person","body":"You haven't heard the other side yet."}`}
Answer with a JSON object only.`;

/** The second reading (user's rule, 2026-12-25: never an absurd one again): what a notification fails on, by sign. */
async function faults(lang: Locale, texts: Texts, made: Pushes): Promise<Partial<Record<SignSlug, string>>> {
  const signs = SIGN_SLUGS.filter((s) => made[s]);
  if (!signs.length) return {};
  const raw = await ask(`You are the strict last reader of a horoscope site's phone notifications in ${LANGUAGE_NAMES[lang]}, a native speaker. Each is shown as "Name, title" with the body under it, and must win over someone half awake who has not read the horoscope. First read title and body alone, as that person; only then compare with the text. Fail it when any of these is true:
- it is not clear at once what happens, or a word needs the text to make sense (who is "the buyer"? what plan?);
- it sounds absurd, comic, or like an advertisement, a news item or a sales site instead of a horoscope;
- its subject is one few people live today: selling an object, a course, a repair, a contest, a service, moving house, a journey to work;
- the body is about something else than the title, is roundabout, or adds nothing;
- it is flat, and nobody would want to open it;
- it is not natural spoken ${LANGUAGE_NAMES[lang]}, has a language mistake, or assumes the reader's gender${lang === "ar" ? " (masculine address is fine; dialect is a mistake)" : ""};
- it says something the text does not hold.
Answer with a JSON object only: every sign as a key, its value "ok" or, in a few words, what is wrong.`,
    `Judge these notifications, as JSON:\n${JSON.stringify(Object.fromEntries(signs.map((s) => [s, { ...made[s], text: texts[s] }])))}`);
  // no clear "ok" is a fail
  return Object.fromEntries(signs.flatMap((s) => (typeof raw[s] === "string" && /^ok\W*$/i.test((raw[s] as string).trim()) ? [] : [[s, String(raw[s] ?? "not judged")]])));
}

/** The notifications of a day in one language; what is too long, missing or fails the second reading is written again. */
async function pushes(lang: Locale, texts: Texts, had: Pushes = {}, before: string[] = []): Promise<Pushes> {
  const out: Pushes = { ...had };
  const wrong: string[] = [];
  for (let turn = 0; turn < 4; turn++) {
    const left = SIGN_SLUGS.filter((s) => !out[s]);
    if (!left.length) break;
    const raw = await ask(PUSH_STYLE(lang), `Write the notifications for these horoscopes. Return a JSON object whose keys are exactly: ${left.join(", ")}. Each value is {"drafts": [one title each from love, money or work, and people, as different as they can be], "title": "…", "body": "…"}, where title and body are the strongest draft, finished.${wrong.length ? `\nThese were refused; take another subject from the text or say it better:\n${wrong.join("\n")}` : ""}${before.length ? `\nTitles of the days before; write different ones:\n${before.join("\n")}` : ""}\nThe horoscopes:\n${JSON.stringify(Object.fromEntries(left.map((s) => [s, texts[s]])))}`);
    const made: Pushes = {};
    for (const s of left) {
      const v = raw[s] as { title?: unknown; body?: unknown } | undefined;
      if (typeof v?.title !== "string" || typeof v.body !== "string") continue;
      const title = v.title.trim().replace(/(?<!\.)\.$/, ""), body = v.body.trim();
      if (title.length >= 5 && title.length <= TITLE && body.length >= 10 && body.length <= BODY) made[s] = { title, body };
      else wrong.push(`${s}: ${title} / ${body}: too long, count the characters`);
    }
    const bad = await faults(lang, texts, made);
    for (const s of left) {
      if (made[s] && !bad[s]) out[s] = made[s];
      else if (made[s]) wrong.push(`${s}: ${made[s].title} / ${made[s].body}: ${bad[s]}`);
    }
  }
  return out;
}
const whole = (p?: Pushes) => SIGN_SLUGS.every((s) => p?.[s]);

/** Writes what a day still misses: the English texts, then every translation not there yet. */
async function write(date: string, had?: Day, before: Day[] = []): Promise<Day> {
  const weekday = new Intl.DateTimeFormat("en", { weekday: "long", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
  const signs = SIGN_SLUGS.map((s) => `"${s}" (${SIGN_NAMES.en[s]})`).join(", ");
  const en = had?.texts.en ?? complete(
    await ask(SYSTEM, `Write the horoscopes for ${weekday}, ${date}. Return a JSON object whose keys are exactly: ${signs}. Each value is an object with the four parts: ${PARTS.map((p) => `"${p}"`).join(", ")}.${before.length ? `\nThe days before, as each sign's opening; today must bring that sign something different in kind, and open differently:\n${before.map((d) => SIGN_SLUGS.map((s) => `${d.date} ${s}: ${d.texts.en?.[s]?.general.split(/(?<=[.!?]) /).slice(0, 2).join(" ")}`).join("\n")).join("\n")}` : ""}`),
    "English",
  );

  const texts: Day["texts"] = { ...had?.texts, en };
  await Promise.all(LOCALES.map(async (lang) => {
    if (texts[lang]) return;
    try {
      const raw = await ask(
        `You are a professional translator for a psychic and tarot website. Translate naturally for native ${LANGUAGE_NAMES[lang]} readers, as direct as the original: never soften a hard sentence. Keep the same JSON keys. Answer with a JSON object only.`,
        // The input itself must mention JSON: OpenAI ignores the instructions for this json_object check.
        `Translate the values of this JSON object:\n${JSON.stringify(en)}`,
      );
      texts[lang] = complete(raw, LANGUAGE_NAMES[lang]);
    } catch (e) {
      console.error(`${LANGUAGE_NAMES[lang]} skipped: ${e instanceof Error ? e.message : e}`);
    }
  }));
  // The notification is only the wrapping: a sign without good words gets none that day (src/lib/horoscopes.ts).
  const push: Day["push"] = { ...had?.push };
  await Promise.all(LOCALES.map(async (lang) => {
    if (!texts[lang] || whole(push[lang])) return;
    try {
      push[lang] = await pushes(lang, texts[lang], push[lang], before.flatMap((d) => SIGN_SLUGS.flatMap((s) => d.push?.[lang]?.[s]?.title ?? [])));
      if (!whole(push[lang])) console.error(`${LANGUAGE_NAMES[lang]} notifications: some signs missing`);
    } catch (e) {
      console.error(`${LANGUAGE_NAMES[lang]} notifications skipped: ${e instanceof Error ? e.message : e}`);
    }
  }));
  console.log(`Horoscopes for ${date}: ${Object.keys(texts).join(", ")}; notifications: ${Object.keys(push).join(", ")}`);
  return { date, generatedAt: had?.generatedAt ?? new Date().toISOString(), texts, push };
}

/** The day in Türkiye, `add` days from now. */
const day = (add: number) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(new Date(Date.now() + add * 86_400_000));

async function main() {
  const forced = arg("date");
  if (forced && !/^\d{4}-\d{2}-\d{2}$/.test(forced)) throw new Error(`Bad --date: ${forced}`);

  // Yesterday stays: west of Türkiye it is still that day for a while.
  const { days } = JSON.parse(await readFile(OUT, "utf8")) as { days: Day[] };
  // (a day in the old form, one text a sign, is written again)
  const kept = new Map(days.filter((d) => d.date >= day(-1) && d.texts.en?.aries?.general).map((d) => [d.date, d]));
  const save = () => writeFile(OUT, JSON.stringify({ days: [...kept.values()].sort((a, b) => a.date.localeCompare(b.date)) }, null, 1) + "\n");
  await save();
  for (const date of forced ? [forced] : [day(0), day(1), day(2)]) {
    const had = forced ? undefined : kept.get(date);
    if (had && LOCALES.every((l) => had.texts[l] && whole(had.push?.[l]))) { console.log(`Horoscopes for ${date}: already written`); continue; }
    kept.set(date, await write(date, had, [...kept.values()].filter((d) => d.date < date)));
    await save();
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
