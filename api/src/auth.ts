/**
 * Members: codes, sessions, the optional password, the "known browser" cookie, the person check and the details
 * checks. Ported from Solimbic's lib/auth.ts (handoff/psychicmien/README.md §3), the same rules:
 * - Codes: 6 digits, kept only as a keyed hash in KV under their purpose, 10 minutes, 5 tries, single use; one a
 *   minute and 10 a day per address.
 * - Sessions: a random token in an HttpOnly cookie, only its SHA-256 in D1, 30 days.
 * - Passwords (optional here): PBKDF2-SHA256 with a per-user salt and a server-side pepper; 5 wrong ones lock the
 *   address for an hour.
 * - The step in between (code sent, account being made) lives in KV under its own random cookie, so no email or
 *   ticket travels through the page.
 * The one difference from Solimbic: no password is needed. The email and its code are the way in (as Canva), and a
 * member may add a password later.
 */
import { codeEmail, LANGS, type Purpose } from "./email.ts";
import { body, cookieOf, fail, istanbulDay, isLocal, secure, sha256, type Ctx } from "./http.ts";

export { LANGS, type Purpose };
export const CODE_SECONDS = 10 * 60;
export const CODE_TRIES = 5;
const SESSION_SECONDS = 30 * 24 * 3600;
const enc = new TextEncoder();
const hex = (u: Uint8Array) => Array.from(u, (b) => b.toString(16).padStart(2, "0")).join("");

/** A plain email address, lower-cased; null when it does not look like one. */
export function cleanEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const e = raw.trim().toLowerCase();
  return e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) ? e : null;
}
export const langIn = (v: unknown) => (typeof v === "string" && LANGS.includes(v) ? v : "en");
/** "a•••@gmail.com": enough for the person to recognise their address on the code screen. */
export const masked = (e: string) => {
  const [n, d] = e.split("@");
  return `${n.slice(0, 1)}${"•".repeat(Math.max(2, Math.min(6, n.length - 1)))}@${d}`;
};

// ---------- codes ----------
/** Six digits, evenly drawn (no modulo bias). */
function newCode() {
  const a = new Uint32Array(1);
  do crypto.getRandomValues(a);
  while (a[0] >= 4294000000);
  return String(a[0] % 1000000).padStart(6, "0");
}
const codeHash = (secret: string, purpose: Purpose, email: string, code: string) => sha256(`${secret}|code|${purpose}|${email}|${code}`);

async function sendCode(c: Ctx, to: string, code: string, lang: string, purpose: Purpose) {
  const m = codeEmail(lang, purpose, code, { name: c.env.MAIL_NAME, site: c.env.SITE_ORIGIN, contact: "hello@wizyclub.com" });
  try {
    await c.env.EMAIL.send({
      from: { email: c.env.MAIL_FROM, name: c.env.MAIL_NAME },
      to,
      replyTo: "hello@wizyclub.com",
      subject: m.subject,
      html: m.html,
      text: m.text,
    });
    return true;
  } catch (e) {
    console.error("email", purpose, e instanceof Error ? e.message : String(e));
    return false;
  }
}

/**
 * Sends a code for one purpose, at most one a minute and ten a day per address. Kept under its purpose, so a sign-in
 * code cannot make an account and the other way round. An account's codes come in its contact language.
 */
export async function issueCode(c: Ctx, purpose: Purpose, email: string, lang: string): Promise<Response | null> {
  const now = Math.floor(Date.now() / 1000);
  const prev = await c.env.KV.get<{ sent: number }>(`code:${purpose}:${email}`, "json");
  if (prev && now - prev.sent < 60) return fail("CODE_WAIT", "A code was just sent. Wait a minute before asking for a new one.", 429);
  const dayKey = `codes:${istanbulDay()}:${email}`;
  const sentToday = Number((await c.env.KV.get(dayKey)) ?? 0);
  if (sentToday >= 10) return fail("CODE_LIMIT", "Too many codes for this email today. Try again tomorrow.", 429);
  if (purpose !== "signup") {
    const pref = await c.env.DB.prepare("SELECT COALESCE(contact_lang, lang) AS lang FROM users WHERE email = ?").bind(email).first<{ lang: string | null }>();
    if (pref?.lang && LANGS.includes(pref.lang)) lang = pref.lang;
  }
  const code = newCode();
  if (isLocal(c)) console.log(`[dev] ${purpose} code for ${email}: ${code}`);
  else if (!(await sendCode(c, email, code, lang, purpose))) return fail("EMAIL_FAILED", "The email could not be sent. Try again in a moment.", 502);
  await c.env.KV.put(`code:${purpose}:${email}`, JSON.stringify({ h: await codeHash(c.env.SESSION_SECRET, purpose, email, code), tries: 0, sent: now }), { expirationTtl: CODE_SECONDS });
  await c.env.KV.put(dayKey, String(sentToday + 1), { expirationTtl: 2 * 86400 });
  return null;
}

/** Checks a typed code; right → null (and the code is used up), wrong → the answer to send back. */
export async function useCode(c: Ctx, purpose: Purpose, email: string, raw: unknown): Promise<Response | null> {
  const code = typeof raw === "string" ? raw.replace(/\D/g, "") : "";
  if (code.length !== 6) return fail("BAD_CODE", "Type the 6-digit code from the email.", 400);
  const key = `code:${purpose}:${email}`;
  const saved = await c.env.KV.get<{ h: string; tries: number; sent: number }>(key, "json");
  if (!saved) return fail("CODE_EXPIRED", "This code has expired. Ask for a new one.", 400);
  if (saved.h !== (await codeHash(c.env.SESSION_SECRET, purpose, email, code))) {
    const tries = saved.tries + 1;
    if (tries >= CODE_TRIES) {
      await c.env.KV.delete(key);
      return fail("CODE_EXPIRED", "Too many wrong tries. Ask for a new code.", 400);
    }
    const left = Math.max(60, saved.sent + CODE_SECONDS - Math.floor(Date.now() / 1000));
    await c.env.KV.put(key, JSON.stringify({ ...saved, tries }), { expirationTtl: left });
    return fail("BAD_CODE", "That code is not right. Check the email and try again.", 400, { left: CODE_TRIES - tries });
  }
  await c.env.KV.delete(key);
  return null;
}

// ---------- the optional password ----------
/** 100,000 rounds: Workers Paid allows the CPU time (Solimbic used 30,000 for the free plan's 10 ms). */
const PW_ROUNDS = 100000;
export const PW_TRIES = 5;
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));
async function pbkdf2(password: string, salt: Uint8Array, rounds: number, pepper: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(`${pepper}|${password.normalize("NFC")}`), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: rounds }, key, 256));
}
export async function hashPassword(password: string, pepper: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${PW_ROUNDS}$${b64(salt)}$${b64(await pbkdf2(password, salt, PW_ROUNDS, pepper))}`;
}
export async function checkPassword(password: string, stored: string | null, pepper: string) {
  const [kind, rounds, salt, want] = (stored || "").split("$");
  if (kind !== "pbkdf2" || !want) {
    await pbkdf2(password, new Uint8Array(16), PW_ROUNDS, pepper); // the same time either way
    return false;
  }
  const got = await pbkdf2(password, unb64(salt), Number(rounds), pepper), exp = unb64(want);
  let diff = got.length ^ exp.length;
  for (let i = 0; i < got.length; i++) diff |= got[i] ^ (exp[i] ?? 0);
  return diff === 0;
}
/** At least 8 characters, with a letter and a digit; at most 200. */
export const goodPassword = (p: unknown): p is string => typeof p === "string" && p.length >= 8 && p.length <= 200 && /\p{L}/u.test(p) && /\d/.test(p);

// ---------- the step in between, under its own cookie ----------
const PENDING = "auth_pending";
export type Pending = {
  kind: "signup" | "login";
  email: string;
  lang: string;
  /** signup: "code-sent" until the code is right, then "email" (or "google" after Google); `link`: an account to link then */
  via: string;
  news?: boolean;
  first?: string | null;
  last?: string | null;
  link?: { p: string; sub: string; email: string };
};
const pendingToken = (req: Request) => cookieOf(req, PENDING)?.match(/^[0-9a-f]{32}$/)?.[0] ?? null;
export const pendingOf = async (c: Ctx): Promise<Pending | null> => {
  const tok = pendingToken(c.req);
  return tok ? c.env.KV.get<Pending>(`pend:${tok}`, "json") : null;
};
export async function setPending(c: Ctx, p: Pending) {
  const old = pendingToken(c.req);
  if (old) await c.env.KV.delete(`pend:${old}`);
  const tok = crypto.randomUUID().replaceAll("-", "");
  await c.env.KV.put(`pend:${tok}`, JSON.stringify(p), { expirationTtl: 30 * 60 });
  return `${PENDING}=${tok}; Path=/; Max-Age=1800; HttpOnly${secure(c)}; SameSite=Lax`;
}
export async function clearPending(c: Ctx) {
  const tok = pendingToken(c.req);
  if (tok) await c.env.KV.delete(`pend:${tok}`);
  return `${PENDING}=; Path=/; Max-Age=0; HttpOnly${secure(c)}; SameSite=Lax`;
}

// ---------- sessions ----------
const COOKIE = "auth";
/**
 * The site's pages (on wizyclub.com) cannot read the HttpOnly session cookie, which lives on api.wizyclub.com. This
 * second cookie, on the whole domain, holds nothing but "1": it only tells the page to ask the API who is signed in,
 * so visitors who never signed in make no API request at all.
 */
const MARK = "wz_in";
const markCookie = (c: Ctx, on: boolean) =>
  `${MARK}=${on ? "1" : ""}${isLocal(c) ? "" : "; Domain=.wizyclub.com"}; Path=/; Max-Age=${on ? SESSION_SECONDS : 0}${secure(c)}; SameSite=Lax`;

/** Starts a signed-in session: the row in D1, the cookie that carries its token, and the marker for the pages. */
export async function startSession(c: Ctx, userId: string): Promise<string[]> {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const now = Math.floor(Date.now() / 1000);
  await c.env.DB.prepare("INSERT INTO auth_sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
    .bind(await sha256(token), userId, now, now + SESSION_SECONDS)
    .run();
  return [`${COOKIE}=${token}; Path=/; Max-Age=${SESSION_SECONDS}; HttpOnly${secure(c)}; SameSite=Lax`, markCookie(c, true)];
}
export const endCookies = (c: Ctx) => [`${COOKIE}=; Path=/; Max-Age=0; HttpOnly${secure(c)}; SameSite=Lax`, markCookie(c, false)];

export type User = {
  id: string;
  email: string;
  lang: string;
  contact_lang: string | null;
  first_name: string | null;
  last_name: string | null;
  birth_date: string;
  country: string | null;
  username: string | null;
  avatar: string | null;
  password_hash: string | null;
  twofa: number;
  news: number;
  weekly: number;
  currency: string | null;
  terms_at: number | null;
  partner: string | null;
};
export const USER_COLS = "u.id, u.email, u.lang, u.contact_lang, u.first_name, u.last_name, u.birth_date, u.country, u.username, u.avatar, u.password_hash, u.twofa, u.news, u.currency, u.terms_at, u.weekly, u.partner";

/** The signed-in member of this request, or null. */
export async function currentUser(c: Ctx): Promise<User | null> {
  const token = cookieOf(c.req, COOKIE);
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
  return c.env.DB.prepare(`SELECT ${USER_COLS} FROM auth_sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?`)
    .bind(await sha256(token), Math.floor(Date.now() / 1000))
    .first<User>();
}
export async function endSession(c: Ctx) {
  const token = cookieOf(c.req, COOKIE);
  if (token && /^[0-9a-f]{64}$/.test(token)) await c.env.DB.prepare("DELETE FROM auth_sessions WHERE token_hash = ?").bind(await sha256(token)).run();
}
export const userByEmail = (c: Ctx, email: string) => c.env.DB.prepare(`SELECT ${USER_COLS} FROM users u WHERE u.email = ?`).bind(email).first<User>();

/** What the page gets about the member: never the password hash, only whether there is one. */
export const publicUser = (u: User) => ({
  id: u.id, // the address of the member's own photo (/avatar/<id>)
  email: u.email,
  firstName: u.first_name,
  lastName: u.last_name,
  birthDate: u.birth_date,
  sign: zodiacOf(u.birth_date),
  country: u.country,
  username: u.username,
  avatar: u.avatar,
  lang: u.lang,
  contactLang: u.contact_lang,
  currency: u.currency,
  news: !!u.news,
  weekly: !!u.weekly,
  partner: u.partner, // their Whop username, when they are a partner (partners.ts)
  hasPassword: !!u.password_hash,
  twofa: !!u.twofa,
  terms: !!u.terms_at, // accepted the terms and privacy policy (members from before 2026-12-20 are asked once)
});

// ---------- the "known browser" cookie: with a password, the code is skipped only in a browser used before ----------
const DEVICE = "dev";
const devMac = async (secret: string, userId: string) => (await sha256(`${secret}|device|${userId}`)).slice(0, 32);
function devIds(req: Request) {
  return (cookieOf(req, DEVICE) || "").split("~").map((x) => x.split(".")).filter(([id, mac]) => id && mac) as [string, string][];
}
export async function knownDevice(c: Ctx, userId: string) {
  for (const [id, mac] of devIds(c.req)) if (id === userId && mac === (await devMac(c.env.SESSION_SECRET, userId))) return true;
  return false;
}
export async function rememberDevice(c: Ctx, userId: string) {
  const rest = devIds(c.req).filter(([id]) => id !== userId).slice(0, 4).map(([id, mac]) => `${id}.${mac}`);
  const value = [`${userId}.${await devMac(c.env.SESSION_SECRET, userId)}`, ...rest].join("~");
  return `${DEVICE}=${value}; Path=/; Max-Age=${365 * 86400}; HttpOnly${secure(c)}; SameSite=Lax`;
}

// ---------- the person check (Cloudflare Turnstile), passed once a day ----------
const HUMAN_SECONDS = 24 * 3600;
const humanMac = (secret: string, until: number) => sha256(`${secret}|human|${until}`);
export async function isHuman(c: Ctx): Promise<boolean> {
  if (!c.env.TURNSTILE_SECRET) {
    if (!isLocal(c)) console.warn("TURNSTILE_SECRET not set: person check skipped");
    return true;
  }
  const m = (cookieOf(c.req, "human") ?? "").match(/^(\d+)\.([0-9a-f]{64})$/);
  return !!m && Number(m[1]) > Date.now() / 1000 && m[2] === (await humanMac(c.env.SESSION_SECRET, Number(m[1])));
}
/** Checks a Turnstile token with Cloudflare; true → the cookie that says so for a day. */
export async function passHuman(c: Ctx, token: unknown): Promise<string | null> {
  if (c.env.TURNSTILE_SECRET) {
    if (typeof token !== "string" || !token || token.length > 2048) return null;
    const form = new FormData();
    form.append("secret", c.env.TURNSTILE_SECRET);
    form.append("response", token);
    const ip = c.req.headers.get("cf-connecting-ip");
    if (ip) form.append("remoteip", ip);
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form }).catch(() => null);
    const j = r?.ok ? await r.json<{ success?: boolean }>().catch(() => null) : null;
    if (j?.success !== true) return null;
  }
  const until = Math.floor(Date.now() / 1000) + HUMAN_SECONDS;
  return `human=${until}.${await humanMac(c.env.SESSION_SECRET, until)}; Path=/; Max-Age=${HUMAN_SECONDS}; HttpOnly${secure(c)}; SameSite=Lax`;
}

// ---------- details ----------
/** Whole years between a YYYY-MM-DD birth date and today (UTC). */
export function ageOf(date: string, now = new Date()) {
  const [y, m, d] = date.split("-").map(Number);
  let age = now.getUTCFullYear() - y;
  if (now.getUTCMonth() + 1 < m || (now.getUTCMonth() + 1 === m && now.getUTCDate() < d)) age--;
  return age;
}
/** A real calendar date, not in the future, not before 1900. */
export function validDate(raw: unknown): string | null {
  if (typeof raw !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const t = Date.parse(`${raw}T00:00:00Z`);
  if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== raw) return null;
  return raw >= "1900-01-01" && t <= Date.now() ? raw : null;
}
/** A person's name part: letters, spaces, apostrophes, hyphens and dots, 1–60 characters. */
export function cleanName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const v = raw.normalize("NFC").replace(/\s+/g, " ").trim();
  return v.length >= 1 && v.length <= 60 && /^[\p{L}\p{M}][\p{L}\p{M} '’.-]*$/u.test(v) ? v : null;
}
/** The sun sign of a birth date (tropical, the usual date ranges), as the site's sign ids. */
export function zodiacOf(date: string | null): string | null {
  if (!date) return null;
  const [, m, d] = date.split("-").map(Number);
  const md = m * 100 + d;
  const signs: [number, string][] = [[120, "capricorn"], [219, "aquarius"], [321, "pisces"], [420, "aries"], [521, "taurus"], [621, "gemini"], [723, "cancer"], [823, "leo"], [923, "virgo"], [1023, "libra"], [1122, "scorpio"], [1222, "sagittarius"], [1232, "capricorn"]];
  return signs.find(([end]) => md < end)?.[1] ?? "capricorn";
}

/**
 * The member's details, checked; used when making the account and when editing it. The birth date is required:
 * members are 18 or older (docs/plan/uyelik.md 0.4). Names and country are the member's choice.
 */
export function details(b: Record<string, unknown>): { first: string | null; last: string | null; birth: string; country: string | null } | { error: Response } {
  const birth = validDate(b.birthDate);
  if (!b.birthDate) return { error: fail("NO_BIRTH_DATE", "Type your date of birth.", 400) };
  if (!birth) return { error: fail("BAD_DATE", "Choose a real date of birth.", 400) };
  if (ageOf(birth) < 18) return { error: fail("TOO_YOUNG", "WizyClub is for people 18 and older.", 400) };
  const first = b.firstName ? cleanName(b.firstName) : null;
  const last = b.lastName ? cleanName(b.lastName) : null;
  if ((b.firstName && !first) || (b.lastName && !last)) return { error: fail("BAD_NAME", "Use letters for your name.", 400) };
  const country = typeof b.country === "string" && /^[A-Z]{2}$/.test(b.country) ? b.country : null;
  return { first, last, birth, country };
}

/** Runs a handler for the signed-in member only (GET without a body, POST with its JSON). */
export const signedIn = (fn: (c: Ctx, u: User, b: Record<string, unknown>) => Promise<Response>) => async (c: Ctx) => {
  const u = await currentUser(c);
  if (!u) return fail("SIGNED_OUT", "Sign in first.", 401);
  return fn(c, u, c.req.method === "GET" ? {} : await body(c));
};
