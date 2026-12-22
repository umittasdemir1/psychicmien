/**
 * Wizy, the site's dream chat (POST /dream): short, natural talk by an AI (OpenAI) that leads to the visitor's dream.
 * A member gets one dream read a day (the day in Türkiye); small talk does not use it up. A guest may chat a little and
 * is told that readings are for members, free. The page sends the talk so far with each message (it lives only there):
 * nothing of it is stored or logged, only KV counters (the member's reading of the day, messages of the day).
 */
import { currentUser, langIn, type User } from "./auth.ts";
import { body, fail, ipKey, istanbulDay, json, limited, RATE_LIMITED, type Ctx } from "./http.ts";
import { KINDS, RULES, type Kind, type Who } from "./wizy.ts";

const MAX = 2000;
const TURNS = 24;
const MEMBER_DAY = 200;
// The page itself stops a guest after 100 messages a day; this one is per internet address, which many phones share.
const GUEST_DAY = 400;

type Turn = { role: "user" | "assistant"; content: string };
type Said = Turn & { join: boolean };

/** The talk as the page sends it, checked: the last turns, ending with the visitor's message. A page from before the
 * chat sends only `text`. */
function talk(b: Record<string, unknown>): Said[] {
  const raw = Array.isArray(b.messages) ? b.messages : [{ role: "user", text: b.text }];
  return raw.slice(-TURNS).flatMap((m): Said[] => {
    const text = typeof m?.text === "string" ? m.text.trim() : "";
    return text ? [{ role: m.role === "assistant" ? "assistant" : "user", content: text, join: m.role === "assistant" && m.kind === "join" }] : [];
  });
}

/** Counts a message of the day; true when there were already `max`. */
async function spent(c: Ctx, key: string, max: number) {
  const n = Number((await c.env.KV.get(key)) ?? 0);
  if (n >= max) return true;
  await c.env.KV.put(key, String(n + 1), { expirationTtl: 2 * 86400 });
  return false;
}

/** The site shows no emoji, and the model slips one in now and then; one that stood for a full stop becomes one. */
export const plain = (text: string) =>
  text
    .replace(/(\S?)\s*\p{Extended_Pictographic}[\p{Emoji_Modifier}\u200d\ufe0f\p{Extended_Pictographic}]*(?=(\s+\p{Lu})?)/gu,
      (_, before: string, next?: string) => before + (next && /[\p{L}\p{N}]/u.test(before) ? "." : ""))
    .trim();

export async function dreamChat(c: Ctx): Promise<Response> {
  if (await limited(c, "dream", 20)) return RATE_LIMITED();
  const b = await body(c);
  const turns = talk(b);
  const last = turns.at(-1);
  if (last?.role !== "user") return fail("BAD_REQUEST", "Write a message.", 400);
  if (turns.some((t) => t.content.length > MAX)) return fail("TOO_LONG", "Shorten your message a little.", 400);
  const lang = langIn(b.lang);

  const u: User | null = await currentUser(c);
  const day = istanbulDay();
  if (await spent(c, u ? `dreamchat:${u.id}:${day}` : `dreamguest:${await ipKey(c)}:${day}`, u ? MEMBER_DAY : GUEST_DAY)) {
    return fail("DAILY_LIMIT", "That is all for today.", 429);
  }
  const key = u && `dream:${u.id}:${day}`;
  const who: Who = !key ? "guest" : (await c.env.KV.get(key)) ? "used" : "member";

  try {
    const res = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { authorization: `Bearer ${c.env.OPENAI_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: c.env.DREAM_MODEL,
        instructions: RULES(lang, who, u?.first_name ?? null, turns.some((t) => t.join)),
        input: turns.map(({ role, content }) => ({ role, content })),
        text: {
          format: {
            type: "json_schema",
            name: "wizy",
            strict: true,
            schema: {
              type: "object",
              properties: { kind: { type: "string", enum: KINDS[who] }, text: { type: "string" } },
              required: ["kind", "text"],
              additionalProperties: false,
            },
          },
        },
        reasoning: { effort: "medium" },
        max_output_tokens: 2500,
        store: false,
      }),
      signal: AbortSignal.timeout(45_000),
    });
    if (!res.ok) throw new Error(`OpenAI ${res.status}`);
    const data = (await res.json()) as { output?: { type?: string; content?: { type?: string; text?: string }[] }[] };
    const raw = (data.output ?? []).filter((o) => o.type === "message").flatMap((o) => o.content ?? []).filter((x) => x.type === "output_text").map((x) => x.text ?? "").join("");
    let answer: { kind: Kind; text: string };
    try { answer = JSON.parse(raw); } catch { throw new Error("unreadable answer"); } // the parse error would quote the talk
    const text = answer.text && plain(answer.text);
    if (!text) throw new Error("empty answer");
    // the day's reading is used up only by a reading that was written
    if (key && answer.kind === "reading") await c.env.KV.put(key, "1", { expirationTtl: 2 * 86400 });
    return json({ kind: answer.kind, text });
  } catch (e) {
    // only the error, never the talk
    console.error("dream", e instanceof Error ? e.message : String(e));
    return fail("UNAVAILABLE", "Wizy cannot answer right now. Try again in a few minutes.", 503);
  }
}
