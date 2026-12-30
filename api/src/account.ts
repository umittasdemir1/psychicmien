/**
 * Signing up and in (docs/plan/uyelik.md 0.2), after Solimbic's handlers (functions/api/[[path]].ts there), passwordless first:
 *
 *   start   email → a code to the email. A known address signs in, a new one makes an account (the answer says which).
 *   verify  the code → signed in (account) or on to the details (new address).
 *   finish  the details (birth date required, 18+) → the account exists from here on, signed in.
 *   login   email + password, for members who chose one; the code is asked only when needed (Solimbic's rule), or
 *           every time when the member chose so.
 *   reset   a code + a new password: "Forgot password?", and "Add a password" for members without one.
 */
import { agreementRow, fullName, keepTextsLater, signerOf, versionsOf } from "./agreements.ts";
import {
  checkPassword, CODE_SECONDS, clearPending, details, endCookies, endSession, goodPassword, hashPassword, isHuman, issueCode,
  knownDevice, langIn, LANGS, masked, passHuman, pendingOf, publicUser, PW_TRIES, rememberDevice, setPending, startSession, useCode,
  userByEmail, cleanEmail, currentUser,
} from "./auth.ts";
import { isProvider, linkStatements } from "./oauth.ts";
import { onList, setList } from "./news.ts";
import { storeOf } from "./store.ts";
import { freeUsername } from "./username.ts";
import { body, cookieOf, fail, json, limited, RATE_LIMITED, sha256, withCookie, type Ctx } from "./http.ts";

const HUMAN_CHECK = () => fail("HUMAN_CHECK", "The security check did not pass. Reload the page and try again.", 403);
const NO_STEP = () => fail("NO_STEP", "Start again: type your email.", 400);
const errCode = async (r: Response) => ((await r.clone().json()) as { error: { code: string } }).error.code;

/** The person check: a Turnstile token → a cookie good for a day. */
export async function human(c: Ctx) {
  if (await limited(c, "human", 20)) return RATE_LIMITED();
  const b = await body(c);
  const cookie = await passHuman(c, b.token);
  return cookie ? withCookie(json({ ok: true }), cookie) : HUMAN_CHECK();
}

/** Who is signed in on this browser (with their lists, cart, orders and coupons), or which step of signing up / in it
 * is at. */
export async function me(c: Ctx) {
  const u = await currentUser(c);
  if (u) {
    // the linked accounts and the member's things (lists, cart, orders, coupons) in one batch
    const { store, more } = await storeOf(c, u.id, [c.env.DB.prepare("SELECT provider, email FROM oauth_links WHERE user_id = ?").bind(u.id)]);
    return json({ user: { ...publicUser(u), links: more[0].results }, store });
  }
  const p = await pendingOf(c);
  const res = json({ user: null, pending: p ? { kind: p.kind, email: p.kind === "signup" ? p.email : masked(p.email), via: p.via, news: !!p.news, firstName: p.first ?? null, lastName: p.last ?? null } : null });
  // signed out elsewhere, or the session ran out: the "signed in" marker goes too, so the site stops asking
  return cookieOf(c.req, "wz_in") ? withCookie(res, ...endCookies(c)) : res;
}

/** Step 1: the email. A code goes to it, for signing in (an account exists) or for making one (none yet). */
export async function start(c: Ctx) {
  if (await limited(c, "auth-code", 5)) return RATE_LIMITED();
  const b = await body(c);
  const email = cleanEmail(b.email);
  if (!email) return fail("BAD_EMAIL", "Type a valid email address.", 400);
  if (!(await isHuman(c))) return HUMAN_CHECK();
  const lang = langIn(b.lang);
  const u = await userByEmail(c, email);
  const kind = u ? "login" : "signup";
  const err = await issueCode(c, kind, email, lang);
  // a code already on its way (asked again within the minute): open the code screen anyway
  if (err && (await errCode(err)) !== "CODE_WAIT") return err;
  const pending = await setPending(c, { kind, email, lang, via: "code-sent", news: b.news === true });
  return withCookie(json({ ok: true, kind, email: kind === "login" ? masked(email) : email, seconds: CODE_SECONDS }), pending);
}

/** Step 2: the code. Signing in → signed in. Making an account → the email is proven; the page asks for the details. */
export async function verify(c: Ctx) {
  if (await limited(c, "auth-verify", 20)) return RATE_LIMITED();
  const p = await pendingOf(c);
  if (!p) return NO_STEP();
  const b = await body(c);
  const err = await useCode(c, p.kind, p.email, b.code);
  if (err) return err;
  if (p.kind === "signup") return withCookie(json({ ok: true, next: "details" }), await setPending(c, { ...p, via: "email" }));
  const u = await userByEmail(c, p.email);
  if (!u) return NO_STEP();
  const login = c.env.DB.prepare("UPDATE users SET last_login = ? WHERE id = ?").bind(Math.floor(Date.now() / 1000), u.id);
  // came with Facebook or Microsoft: the code proved the email, so that account is linked now (oauth.ts)
  await c.env.DB.batch([login, ...(isProvider(p.link?.p) ? linkStatements(c, u.id, p.link.p, p.link.sub, p.link.email) : [])]);
  return withCookie(json({ user: publicUser(u) }), await clearPending(c), ...(await startSession(c, u.id)), await rememberDevice(c, u.id));
}

/** Step 3 (new address): the details. The account exists only from here, and is signed in. */
export async function finish(c: Ctx) {
  if (await limited(c, "auth-verify", 20)) return RATE_LIMITED();
  const p = await pendingOf(c);
  if (p?.kind !== "signup" || (p.via !== "email" && p.via !== "google")) return NO_STEP();
  const b = await body(c);
  const d = details(b);
  if ("error" in d) return d.error;
  const terms = versionsOf(b.terms, ["terms", "privacy"], "signup");
  if (!terms) return fail("NO_TERMS", "Accept the terms of service and the privacy policy.", 400);
  if (await userByEmail(c, p.email)) return fail("EMAIL_TAKEN", "There is already an account with this email. Sign in instead.", 409);
  const now = Math.floor(Date.now() / 1000);
  // the box ticked, or the address already on the newsletter's list (the footer form): the switch starts on
  const ticked = b.news === true || (b.news !== false && !!p.news);
  const news = ticked || (await onList(c, p.email));
  const id = crypto.randomUUID();
  const lang = langIn(b.lang ?? p.lang);
  // the language the form asks for: everything we write to them is in it, whatever the site is read in
  const contact = typeof b.contactLang === "string" && LANGS.includes(b.contactLang) ? b.contactLang : null;
  const stmts = [
    c.env.DB.prepare(`INSERT INTO users (id, email, created_at, last_login, lang, first_name, last_name, birth_date, country, news, username, terms_at, contact_lang)
      VALUES (?1, ?2, ?3, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?3, ?11)`).bind(id, p.email, now, lang, d.first ?? p.first ?? null, d.last ?? p.last ?? null, d.birth, d.country, news ? 1 : 0, await freeUsername(c), contact),
    await agreementRow(c, { userId: id, email: p.email, kind: "terms", version: terms, lang, at: now, ...signerOf(c, fullName(d.first ?? p.first, d.last ?? p.last)) }),
  ];
  if (news) stmts.push(setList(c, p.email, true, contact ?? lang, now));
  if (ticked) stmts.push(await consentRow(c, id, p.email, true, lang, now)); // else the footer form's own proof stands
  // made after "Continue with Google" (or Facebook, Microsoft): that account is linked from the start
  if (isProvider(p.link?.p)) stmts.push(...linkStatements(c, id, p.link.p, p.link.sub, p.link.email));
  await c.env.DB.batch(stmts);
  keepTextsLater(c, lang, terms);
  const u = await userByEmail(c, p.email);
  if (!u) return fail("INTERNAL", "Something went wrong on our side.", 500);
  return withCookie(json({ user: publicUser(u) }), await clearPending(c), ...(await startSession(c, u.id)), await rememberDevice(c, u.id));
}

/** The newsletter consent, as a new row (none is ever changed): who, when, in which language, to which wording. */
export const NEWS_TEXT_VERSION = "2026-12-20";
export async function consentRow(c: Ctx, userId: string | null, email: string, granted: boolean, lang: string, at: number) {
  return c.env.DB.prepare(
    "INSERT INTO consents (user_id, email_hash, kind, granted, lang, text_version, at) VALUES (?, ?, 'news', ?, ?, ?, ?)",
  ).bind(userId, await sha256(email.toLowerCase()), granted ? 1 : 0, lang, NEWS_TEXT_VERSION, at);
}

/** A new code for the step the browser is at. */
export async function resend(c: Ctx) {
  if (await limited(c, "auth-code", 5)) return RATE_LIMITED();
  const p = await pendingOf(c);
  if (!p) return NO_STEP();
  if (!(await isHuman(c))) return HUMAN_CHECK();
  return (await issueCode(c, p.kind, p.email, p.lang)) ?? json({ ok: true, seconds: CODE_SECONDS });
}

/**
 * Email + password, for members who added one. Right → signed in, or a code first when it adds something: the member
 * chose "every time", this browser is new to the account, or wrong passwords came first. Five wrong passwords for one
 * address lock it for an hour (the same for addresses without an account).
 */
export async function login(c: Ctx) {
  if (await limited(c, "auth-login", 8)) return RATE_LIMITED();
  const b = await body(c);
  const email = cleanEmail(b.email);
  if (!email || typeof b.password !== "string" || !b.password) return fail("BAD_LOGIN", "Type your email and password.", 400);
  if (!(await isHuman(c))) return HUMAN_CHECK();
  const now = Math.floor(Date.now() / 1000);
  const lock = Number((await c.env.KV.get(`pwlock:${email}`)) ?? 0);
  if (lock > now) return fail("LOCKED", "Too many wrong passwords. Signing in with a password is locked for a while.", 429, { minutes: Math.ceil((lock - now) / 60) });
  const u = await userByEmail(c, email);
  if (!(await checkPassword(b.password, u?.password_hash ?? null, c.env.SESSION_SECRET))) {
    const f = (await c.env.KV.get<{ n: number; first: number }>(`pwfail:${email}`, "json")) ?? { n: 0, first: now };
    f.n++;
    if (f.n >= PW_TRIES) {
      await c.env.KV.put(`pwlock:${email}`, String(now + 3600), { expirationTtl: 3600 });
      await c.env.KV.delete(`pwfail:${email}`);
      return fail("LOCKED", "Too many wrong passwords. Signing in with a password is locked for a while.", 429, { minutes: 60 });
    }
    await c.env.KV.put(`pwfail:${email}`, JSON.stringify(f), { expirationTtl: Math.max(60, f.first + 3600 - now) });
    return fail("BAD_LOGIN", "The email or password is not right.", 400, { left: PW_TRIES - f.n });
  }
  const hadWrong = !!(await c.env.KV.get(`pwfail:${email}`));
  await c.env.KV.delete(`pwfail:${email}`);
  if (!u!.twofa && !hadWrong && (await knownDevice(c, u!.id))) {
    await c.env.DB.prepare("UPDATE users SET last_login = ? WHERE id = ?").bind(now, u!.id).run();
    return withCookie(json({ user: publicUser(u!) }), await clearPending(c), ...(await startSession(c, u!.id)), await rememberDevice(c, u!.id));
  }
  const err = await issueCode(c, "login", email, u!.lang);
  if (err && (await errCode(err)) !== "CODE_WAIT") return err;
  return withCookie(json({ ok: true, kind: "login", email: masked(email), seconds: CODE_SECONDS }), await setPending(c, { kind: "login", email, lang: u!.lang, via: "password" }));
}

/**
 * Forgot password / add a password, step 1: a code goes to the email if it has an account. The answer is the same
 * either way, so nobody can test which addresses have one.
 */
export async function resetCode(c: Ctx) {
  if (await limited(c, "auth-code", 5)) return RATE_LIMITED();
  const b = await body(c);
  const email = cleanEmail(b.email);
  if (!email) return fail("BAD_EMAIL", "Type a valid email address.", 400);
  if (!(await isHuman(c))) return HUMAN_CHECK();
  const u = await userByEmail(c, email);
  if (u) {
    const err = await issueCode(c, "reset", email, u.lang);
    if (err && (await errCode(err)) === "CODE_LIMIT") return err;
  }
  return json({ ok: true, seconds: CODE_SECONDS });
}

/**
 * Step 2: the code and the new password. Every other signed-in browser of the account is signed out; this one is
 * signed in at once (the code has just proved the person).
 */
export async function resetFinish(c: Ctx) {
  if (await limited(c, "auth-verify", 20)) return RATE_LIMITED();
  const b = await body(c);
  const email = cleanEmail(b.email);
  if (!email) return fail("BAD_EMAIL", "Type a valid email address.", 400);
  if (!goodPassword(b.password)) return fail("WEAK_PASSWORD", "Choose a password of at least 8 characters, with letters and a number.", 400);
  const err = await useCode(c, "reset", email, b.code);
  if (err) return err;
  const u = await userByEmail(c, email);
  if (!u) return fail("CODE_EXPIRED", "This code has expired. Ask for a new one.", 400);
  const now = Math.floor(Date.now() / 1000);
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE users SET password_hash = ?, last_login = ? WHERE id = ?").bind(await hashPassword(b.password, c.env.SESSION_SECRET), now, u.id),
    c.env.DB.prepare("DELETE FROM auth_sessions WHERE user_id = ?").bind(u.id),
  ]);
  await c.env.KV.delete(`pwlock:${email}`);
  await c.env.KV.delete(`pwfail:${email}`);
  const fresh = (await userByEmail(c, email))!;
  return withCookie(json({ ok: true, user: publicUser(fresh) }), await clearPending(c), ...(await startSession(c, u.id)), await rememberDevice(c, u.id));
}

export async function logout(c: Ctx) {
  await endSession(c);
  return withCookie(json({ ok: true }), ...endCookies(c), await clearPending(c));
}
