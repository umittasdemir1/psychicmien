/**
 * Usernames (Solimbic's rule): every account gets a free one when it is made ("lunar-moon-42"); the member may change
 * it in Edit profile, and the dice there asks for another suggestion.
 */
import { json, limited, RATE_LIMITED, type Ctx } from "./http.ts";

/** 3 to 30 small letters or digits; dots, dashes and underscores may go between them (Solimbic's rule). */
export function cleanUsername(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const v = raw.trim().replace(/^@/, "").toLowerCase();
  return /^[a-z0-9](?:[a-z0-9._-]{1,28})[a-z0-9]$/.test(v) && !/[._-]{2}/.test(v) ? v : null;
}
const FIRST = ["lunar", "silver", "golden", "quiet", "bright", "velvet", "amber", "misty", "starry", "gentle", "wild", "rosy", "sunny", "deep", "calm", "violet"];
const SECOND = ["moon", "star", "comet", "rose", "owl", "lotus", "sage", "tide", "ember", "willow", "dawn", "river", "cloud", "fern", "pearl", "aurora"];
const pick = (a: string[]) => a[crypto.getRandomValues(new Uint32Array(1))[0] % a.length];
const randomUsername = () => `${pick(FIRST)}-${pick(SECOND)}-${10 + (crypto.getRandomValues(new Uint32Array(1))[0] % 90)}`;
export async function freeUsername(c: Ctx) {
  for (let i = 0; i < 8; i++) {
    const u = randomUsername();
    if (!(await c.env.DB.prepare("SELECT 1 FROM users WHERE username = ?").bind(u).first())) return u;
  }
  return `${randomUsername()}-${crypto.randomUUID().slice(0, 4)}`;
}

/** A free username suggestion (the dice next to the field). */
export const suggestUsername = async (c: Ctx) => (await limited(c, "username", 30)) ? RATE_LIMITED() : json({ username: await freeUsername(c) });
