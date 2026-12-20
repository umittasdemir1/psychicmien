/**
 * The signed-in member's account (UYELIK-PLAN 0.4–0.6), after Solimbic's handlers: the profile (birth date stays
 * required, 18+), username, avatar, contact preferences (when the code is asked, the language we write in, the
 * newsletter), the site language and currency kept with the account, favourites and the watchlist, and deleting the
 * account for good.
 */
import { CODE_SECONDS, checkPassword, currentUser, details, endCookies, issueCode, LANGS, publicUser, useCode, type User } from "./auth.ts";
import { consentRow } from "./account.ts";
import { body, fail, json, limited, RATE_LIMITED, type Ctx } from "./http.ts";

const SIGNED_OUT = () => fail("SIGNED_OUT", "Sign in first.", 401);
type Signed = (c: Ctx, u: User, b: Record<string, unknown>) => Promise<Response>;
/** Runs a handler for the signed-in member only. */
export const signedIn = (fn: Signed) => async (c: Ctx) => {
  const u = await currentUser(c);
  if (!u) return SIGNED_OUT();
  return fn(c, u, c.req.method === "GET" ? {} : await body(c));
};

// ---------- profile ----------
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
async function freeUsername(c: Ctx) {
  for (let i = 0; i < 8; i++) {
    const u = randomUsername();
    if (!(await c.env.DB.prepare("SELECT 1 FROM users WHERE username = ?").bind(u).first())) return u;
  }
  return `${randomUsername()}-${crypto.randomUUID().slice(0, 4)}`;
}

/** A free username suggestion (the dice next to the field). */
export const suggestUsername = async (c: Ctx) => (await limited(c, "username", 30)) ? RATE_LIMITED() : json({ username: await freeUsername(c) });

/** Name, birth date, country and username (Edit profile). */
export const saveProfile = signedIn(async (c, u, b) => {
  const d = details(b);
  if ("error" in d) return d.error;
  let username = u.username;
  if (b.username !== undefined && b.username !== null && b.username !== "") {
    username = cleanUsername(b.username);
    if (!username) return fail("BAD_USERNAME", "Use 3 to 30 small letters or digits; dots, dashes and underscores may go between them.", 400);
    if (username !== u.username && (await c.env.DB.prepare("SELECT 1 FROM users WHERE username = ?").bind(username).first())) return fail("USERNAME_TAKEN", "This username is taken. Try another one.", 409);
  } else if (b.username === null || b.username === "") username = null;
  const r = await c.env.DB.prepare("UPDATE users SET first_name = ?, last_name = ?, birth_date = ?, country = ?, username = ? WHERE id = ?")
    .bind(d.first, d.last, d.birth, d.country, username, u.id)
    .run()
    .catch(() => null);
  if (!r) return fail("USERNAME_TAKEN", "This username is taken. Try another one.", 409); // taken in the same moment
  return json({ user: publicUser({ ...u, first_name: d.first, last_name: d.last, birth_date: d.birth, country: d.country, username }) });
});

// ---------- avatar: a ready-made one (the 24 CC0 pictures Solimbic uses) or the member's own photo ----------
export const PRESETS = ["notionists", "lorelei", "open-peeps", "thumbs"].flatMap((s) => [1, 2, 3, 4, 5, 6].map((n) => `${s}-${n}`));

/** A photo the page made (a 256 px square): JPEG, PNG or WebP by its first bytes, at most 200 KB. */
function photoBytes(dataUrl: unknown): { bytes: Uint8Array; type: string } | null {
  if (typeof dataUrl !== "string" || dataUrl.length > 280000) return null;
  const m = dataUrl.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return null;
  const bytes = Uint8Array.from(atob(m[2]), (ch) => ch.charCodeAt(0));
  const is = (...v: number[]) => v.every((x, i) => bytes[i] === x);
  const type = is(0xff, 0xd8, 0xff) ? "image/jpeg" : is(0x89, 0x50, 0x4e, 0x47) ? "image/png" : is(0x52, 0x49, 0x46, 0x46) && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP" ? "image/webp" : null;
  return type && bytes.length <= 200000 ? { bytes, type } : null;
}

export const setAvatar = signedIn(async (c, u, b) => {
  if (await limited(c, "avatar", 10)) return RATE_LIMITED();
  let avatar: string | null;
  if (b.preset === null) avatar = null; // back to the default
  else if (typeof b.preset === "string" && PRESETS.includes(b.preset)) avatar = `preset:${b.preset}`;
  else {
    const photo = photoBytes(b.photo);
    if (!photo) return fail("BAD_PHOTO", "That picture could not be used. Try a JPG or PNG photo.", 400);
    await c.env.KV.put(`avatar:${u.id}`, photo.bytes, { metadata: { type: photo.type } });
    avatar = `photo:${Date.now().toString(36)}`;
  }
  if (!avatar?.startsWith("photo:")) await c.env.KV.delete(`avatar:${u.id}`);
  await c.env.DB.prepare("UPDATE users SET avatar = ? WHERE id = ?").bind(avatar, u.id).run();
  return json({ user: publicUser({ ...u, avatar }) });
});

/** A member's own photo; the address carries a version, so it can be kept for a long time. */
export async function avatarPhoto(c: Ctx) {
  const id = c.url.pathname.split("/")[2] ?? "";
  if (!/^[0-9a-f-]{36}$/.test(id)) return fail("NOT_FOUND", "No picture.", 404);
  const { value, metadata } = await c.env.KV.getWithMetadata<{ type: string }>(`avatar:${id}`, "arrayBuffer");
  if (!value) return fail("NOT_FOUND", "No picture.", 404);
  return new Response(value, { headers: { "content-type": metadata?.type || "image/jpeg", "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" } });
}

// ---------- contact preferences, language, currency ----------
/** The newsletter on or off. Every change is a new consent row (proof); none is changed or deleted. */
export const setNews = signedIn(async (c, u, b) => {
  const news = b.news === true ? 1 : 0;
  const now = Math.floor(Date.now() / 1000);
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE users SET news = ? WHERE id = ?").bind(news, u.id),
    await consentRow(c, u.id, u.email, !!news, u.contact_lang ?? u.lang, now),
  ]);
  return json({ user: publicUser({ ...u, news }) });
});

/** The language our emails are written in (NULL = the site language). */
export const setContact = signedIn(async (c, u, b) => {
  let lang = u.contact_lang;
  if (b.lang !== undefined) {
    if (b.lang !== null && (typeof b.lang !== "string" || !LANGS.includes(b.lang))) return fail("BAD_LANG", "Unknown language.", 400);
    lang = b.lang as string | null;
  }
  await c.env.DB.prepare("UPDATE users SET contact_lang = ? WHERE id = ?").bind(lang, u.id).run();
  return json({ user: publicUser({ ...u, contact_lang: lang }) });
});

/** With a password: a code at every sign-in ("Every time") or only when needed. Without one there is always a code. */
export const setTwofa = signedIn(async (c, u, b) => {
  if (!u.password_hash) return fail("NO_PASSWORD", "Every sign-in already asks for a code from your email.", 400);
  const on = b.on === true ? 1 : 0;
  await c.env.DB.prepare("UPDATE users SET twofa = ? WHERE id = ?").bind(on, u.id).run();
  return json({ user: publicUser({ ...u, twofa: on }) });
});

/** The language chosen on the site, kept with the account. */
export const setLang = signedIn(async (c, u, b) => {
  if (typeof b.lang !== "string" || !LANGS.includes(b.lang)) return fail("BAD_LANG", "Unknown language.", 400);
  if (b.lang !== u.lang) await c.env.DB.prepare("UPDATE users SET lang = ? WHERE id = ?").bind(b.lang, u.id).run();
  return json({ ok: true, lang: b.lang });
});

/** The menu's currency, kept with the account (three capital letters; the site knows which it offers). */
export const setCurrency = signedIn(async (c, u, b) => {
  if (typeof b.currency !== "string" || !/^[A-Z]{3}$/.test(b.currency)) return fail("BAD_CURRENCY", "Unknown currency.", 400);
  await c.env.DB.prepare("UPDATE users SET currency = ? WHERE id = ?").bind(b.currency, u.id).run();
  return json({ ok: true, currency: b.currency });
});

// ---------- favourites and the watchlist ----------
const KINDS = ["fav", "watch"] as const;
const MAX_ITEMS = 200;
const listingId = (v: unknown) => (typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : null);

async function itemsOf(c: Ctx, userId: string) {
  const rows = (await c.env.DB.prepare("SELECT kind, listing_id FROM member_items WHERE user_id = ? ORDER BY added_at DESC").bind(userId).all<{ kind: string; listing_id: number }>()).results;
  return { fav: rows.filter((r) => r.kind === "fav").map((r) => r.listing_id), watch: rows.filter((r) => r.kind === "watch").map((r) => r.listing_id) };
}
export const getItems = signedIn(async (c, u) => json(await itemsOf(c, u.id)));

/** One reading on or off a list. */
export const setItem = signedIn(async (c, u, b) => {
  const kind = KINDS.find((k) => k === b.kind), id = listingId(b.listingId);
  if (!kind || !id) return fail("BAD_REQUEST", "Request refused.", 400);
  if (b.on === false) await c.env.DB.prepare("DELETE FROM member_items WHERE user_id = ? AND kind = ? AND listing_id = ?").bind(u.id, kind, id).run();
  else {
    const n = await c.env.DB.prepare("SELECT count(*) AS n FROM member_items WHERE user_id = ? AND kind = ?").bind(u.id, kind).first<{ n: number }>();
    if ((n?.n ?? 0) >= MAX_ITEMS) return fail("TOO_MANY", "This list is full.", 400);
    await c.env.DB.prepare("INSERT OR IGNORE INTO member_items (user_id, kind, listing_id, added_at) VALUES (?, ?, ?, ?)").bind(u.id, kind, id, Math.floor(Date.now() / 1000)).run();
  }
  return json(await itemsOf(c, u.id));
});

/** At sign-in: what this browser saved before is added to the account (merged, nothing removed). */
export const mergeItems = signedIn(async (c, u, b) => {
  const now = Math.floor(Date.now() / 1000);
  const stmts: D1PreparedStatement[] = [];
  for (const kind of KINDS) {
    const ids = Array.isArray(b[kind]) ? (b[kind] as unknown[]).map(listingId).filter((x): x is number => x !== null).slice(0, MAX_ITEMS) : [];
    for (const id of ids) stmts.push(c.env.DB.prepare("INSERT OR IGNORE INTO member_items (user_id, kind, listing_id, added_at) VALUES (?, ?, ?, ?)").bind(u.id, kind, id, now));
  }
  if (stmts.length) await c.env.DB.batch(stmts);
  return json(await itemsOf(c, u.id));
});

// ---------- delete the account ----------
/** Without a password, deleting is confirmed with a code sent to the account's email. */
export const deleteCode = signedIn(async (c, u) => {
  if (await limited(c, "auth-code", 5)) return RATE_LIMITED();
  return (await issueCode(c, "delete", u.email, u.contact_lang ?? u.lang)) ?? json({ ok: true, seconds: CODE_SECONDS });
});

/**
 * Deletes the account for good: the member, every signed-in browser, linked accounts, favourites and the photo.
 * Confirmed with the password (members who have one) or the emailed code. The consent rows stay without the member
 * (only the email's hash), so an earlier "no more emails" is still honoured.
 */
export const deleteAccount = signedIn(async (c, u, b) => {
  if (await limited(c, "auth-login", 8)) return RATE_LIMITED();
  if (typeof b.password === "string" && b.password) {
    if (!(await checkPassword(b.password, u.password_hash, c.env.SESSION_SECRET))) return fail("BAD_PASSWORD", "That password is not right.", 400);
  } else {
    const err = await useCode(c, "delete", u.email, b.code);
    if (err) return err;
  }
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE consents SET user_id = NULL WHERE user_id = ?").bind(u.id),
    c.env.DB.prepare("DELETE FROM auth_sessions WHERE user_id = ?").bind(u.id),
    c.env.DB.prepare("DELETE FROM oauth_links WHERE user_id = ?").bind(u.id),
    c.env.DB.prepare("DELETE FROM member_items WHERE user_id = ?").bind(u.id),
    c.env.DB.prepare("DELETE FROM users WHERE id = ?").bind(u.id),
  ]);
  await c.env.KV.delete(`avatar:${u.id}`);
  const res = json({ ok: true });
  for (const k of endCookies(c)) res.headers.append("set-cookie", k);
  return res;
});
