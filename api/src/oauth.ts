/**
 * "Continue with Google / Facebook / Microsoft" (docs/plan/uyelik.md 0.2, 7.4), after Solimbic's OAuth, with PKCE added where the
 * provider takes it. The provider tells us who came back (its own id for them, an email, a name):
 *   - an account linked to that id → signed in (a code first only when the member chose a code every time);
 *   - Google says the email is verified, so it is enough: the account with that email is signed in and linked, or the
 *     page asks for the details of a new one;
 *   - Facebook and Microsoft do not promise that the email is theirs (at Microsoft a company can write any address on an
 *     account), so the first time a code goes to it; the right code links the account, and from then on none is asked.
 * "Link" from the account window ties the provider's account to the member signed in.
 * Redirect URIs registered at each: https://api.wizyclub.com/auth/{google|facebook|microsoft}/callback
 * A provider without its keys is off here; which buttons the site shows is ACCOUNTS.providers (src/config/site.ts).
 */
import { cleanEmail, currentUser, issueCode, langIn, rememberDevice, setPending, signedIn, startSession, USER_COLS, userByEmail, type User } from "./auth.ts";
import { cookieOf, fail, json, limited, secure, withCookie, type Ctx } from "./http.ts";

export const PROVIDERS = ["google", "facebook", "microsoft"] as const;
export type Provider = (typeof PROVIDERS)[number];
export const isProvider = (p: unknown): p is Provider => PROVIDERS.includes(p as Provider);
const keysOf = (env: Env, p: Provider) =>
  ({ google: [env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET], facebook: [env.FACEBOOK_CLIENT_ID, env.FACEBOOK_CLIENT_SECRET], microsoft: [env.MICROSOFT_CLIENT_ID, env.MICROSOFT_CLIENT_SECRET] })[p];
const ready = (env: Env, p: Provider) => keysOf(env, p).every(Boolean);
const callbackUrl = (c: Ctx, p: Provider) => `${c.url.origin}/auth/${p}/callback`;
const FACEBOOK = "v27.0";
const AUTHORIZE: Record<Provider, string> = {
  google: "https://accounts.google.com/o/oauth2/v2/auth",
  facebook: `https://www.facebook.com/${FACEBOOK}/dialog/oauth`,
  microsoft: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
};
const TOKEN = { google: "https://oauth2.googleapis.com/token", microsoft: "https://login.microsoftonline.com/common/oauth2/v2.0/token" };
/** Only a path on the site: never another host. */
const safeBack = (raw: unknown) => (typeof raw === "string" && /^\/(?!\/)[^\s]*$/.test(raw) ? raw : "/");
const redirect = (to: string) => new Response(null, { status: 302, headers: { location: to, "cache-control": "no-store" } });
const b64url = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64urlJson = (part: string) =>
  JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((part.length + 3) % 4)), (ch) => ch.charCodeAt(0))));

type Saved = { p: Provider; back: string; link: string | null; news: boolean; lang: string; verifier: string };
const STATE_COOKIE = "oauth_state";

/** Off to the provider, with a one-time state tied to this browser and a PKCE verifier kept here. */
export const oauthStart = (p: Provider) => async (c: Ctx) => {
  const back = safeBack(c.url.searchParams.get("back"));
  const site = c.env.SITE_ORIGIN;
  const join = back.includes("?") ? "&" : "?";
  if (!ready(c.env, p)) return redirect(`${site}${back}${join}auth_error=NOT_READY`);
  if (await limited(c, "oauth", 20)) return redirect(`${site}${back}${join}auth_error=RATE_LIMITED`);
  let link: string | null = null;
  if (c.url.searchParams.get("link") === "1") {
    const u = await currentUser(c);
    if (!u) return redirect(`${site}${back}${join}auth_error=SIGNED_OUT`);
    link = u.id;
  }
  const state = crypto.randomUUID().replaceAll("-", "");
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
  const saved: Saved = { p, back, link, news: c.url.searchParams.get("news") === "1", lang: langIn(c.url.searchParams.get("lang")), verifier };
  await c.env.KV.put(`oauth:${state}`, JSON.stringify(saved), { expirationTtl: 600 });
  const q = new URLSearchParams({ client_id: keysOf(c.env, p)[0]!, redirect_uri: callbackUrl(c, p), response_type: "code", state });
  if (p === "facebook") q.set("scope", "email,public_profile");
  else for (const [k, v] of Object.entries({ scope: "openid email profile", prompt: "select_account", code_challenge: challenge, code_challenge_method: "S256" })) q.set(k, v);
  return withCookie(redirect(`${AUTHORIZE[p]}?${q}`), `${STATE_COOKIE}=${state}; Path=/auth/${p}; Max-Age=600; HttpOnly${secure(c)}; SameSite=Lax`);
};

/** Who came back. `proven`: the provider vouches that the email is theirs. */
type Who = { sub: string; email: string | null; proven: boolean; first: string | null; last: string | null };
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const jsonOf = async (r: Response | null) => (r?.ok ? await r.json<Record<string, unknown>>().catch(() => null) : null);

/** The code from the redirect, turned into who it is; null when that fails. */
async function identity(c: Ctx, p: Provider, code: string, verifier: string): Promise<Who | null> {
  const [id, secret] = keysOf(c.env, p) as [string, string];
  if (p === "facebook") {
    const q = new URLSearchParams({ client_id: id, client_secret: secret, redirect_uri: callbackUrl(c, p), code });
    const token = text((await jsonOf(await fetch(`https://graph.facebook.com/${FACEBOOK}/oauth/access_token?${q}`).catch(() => null)))?.access_token);
    if (!token) return null;
    const u = await jsonOf(await fetch(`https://graph.facebook.com/${FACEBOOK}/me?fields=id,email,first_name,last_name`, { headers: { authorization: `Bearer ${token}` } }).catch(() => null));
    return u?.id ? { sub: String(u.id), email: text(u.email), proven: false, first: text(u.first_name), last: text(u.last_name) } : null;
  }
  const j = await jsonOf(await fetch(TOKEN[p], {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: id, client_secret: secret, redirect_uri: callbackUrl(c, p), grant_type: "authorization_code", code_verifier: verifier }),
  }).catch(() => null));
  // The ID token came straight from the provider over TLS (this request), so its claims can be read without the signature.
  const claims = j?.id_token ? b64urlJson(String(j.id_token).split(".")[1]) : null;
  if (!claims?.sub || claims.aud !== id) return null;
  if (p === "google" && (!claims.email || claims.email_verified !== true)) return null;
  // Microsoft gives one name; the page asks for the rest. A company account without an email signs in with its address.
  const [first, ...rest] = (text(claims.name) ?? "").split(/\s+/);
  return {
    sub: String(claims.sub), email: text(claims.email) ?? (p === "microsoft" ? text(claims.preferred_username) : null), proven: p === "google",
    first: text(claims.given_name) ?? (p === "microsoft" ? text(first) : null), last: text(claims.family_name) ?? (p === "microsoft" ? text(rest.join(" ")) : null),
  };
}

const linkOwner = async (c: Ctx, p: Provider, sub: string) =>
  (await c.env.DB.prepare("SELECT user_id FROM oauth_links WHERE provider = ? AND subject = ?").bind(p, sub).first<{ user_id: string }>())?.user_id ?? null;

/** One account of each provider per member: a new one replaces the old. */
export function linkStatements(c: Ctx, userId: string, p: Provider, sub: string, email: string | null) {
  return [
    c.env.DB.prepare("DELETE FROM oauth_links WHERE user_id = ? AND provider = ? AND subject != ?").bind(userId, p, sub),
    c.env.DB.prepare("INSERT INTO oauth_links (provider, subject, user_id, email, linked_at) VALUES (?5, ?1, ?2, ?3, ?4) ON CONFLICT (provider, subject) DO UPDATE SET email = ?3")
      .bind(sub, userId, email, Math.floor(Date.now() / 1000), p),
  ];
}

/** Back from the provider. Every way out goes back to the page the member started on, with what happened in the address. */
export const oauthBack = (p: Provider) => async (c: Ctx) => {
  const state = c.url.searchParams.get("state") || "";
  const saved = /^[0-9a-f]{32}$/.test(state) ? await c.env.KV.get<Saved>(`oauth:${state}`, "json") : null;
  const clear = `${STATE_COOKIE}=; Path=/auth/${p}; Max-Age=0; HttpOnly${secure(c)}; SameSite=Lax`;
  const back = `${c.env.SITE_ORIGIN}${safeBack(saved?.back)}`;
  const join = back.includes("?") ? "&" : "?";
  const out = (q: string, ...cookies: string[]) => withCookie(redirect(q ? `${back}${join}${q}` : back), clear, ...cookies);
  if (!saved || saved.p !== p || cookieOf(c.req, STATE_COOKIE) !== state) return out("auth_error=OAUTH_STATE");
  await c.env.KV.delete(`oauth:${state}`);
  const code = c.url.searchParams.get("code");
  if (!code) return out(""); // "Cancel" there: just go back
  const who = await identity(c, p, code, saved.verifier);
  const email = who?.email ? cleanEmail(who.email) : null;
  if (!who) return out("auth_error=OAUTH_FAILED");

  // Linking from the account window: tied to the member signed in, if no one else has this account.
  if (saved.link) {
    const u = await currentUser(c);
    if (!u || u.id !== saved.link) return out("auth_error=SIGNED_OUT");
    const owner = await linkOwner(c, p, who.sub);
    if (owner && owner !== u.id) return out("auth_error=LINK_TAKEN");
    await c.env.DB.batch(linkStatements(c, u.id, p, who.sub, email));
    return out(`auth_linked=${p}`);
  }

  // Signing in: the account this one is linked to, else the account with the same email.
  const owner = await linkOwner(c, p, who.sub);
  if (!owner && !email) return out("auth_error=OAUTH_FAILED");
  const u = owner ? await c.env.DB.prepare(`SELECT ${USER_COLS} FROM users u WHERE u.id = ?`).bind(owner).first<User>() : await userByEmail(c, email!);
  const link = { p, sub: who.sub, email: email ?? "" };
  if (!owner && !who.proven) {
    // the email is only what the provider says: a code to it first; the right one signs in (or up) and links (account.ts)
    const kind = u ? "login" : "signup";
    if (!(await sendCode(c, kind, u?.email ?? email!, u ? (u.contact_lang ?? u.lang) : saved.lang))) return out("auth_error=CODE_LIMIT");
    return out("auth_step=code", await setPending(c, { kind, email: u?.email ?? email!, lang: u?.lang ?? saved.lang, via: "code-sent", news: saved.news, first: who.first, last: who.last, link }));
  }
  if (u) {
    if (!owner) await c.env.DB.batch(linkStatements(c, u.id, p, who.sub, email)); // the same email: tied from now on
    if (u.twofa) {
      // the member asked for a code at every sign-in: it goes to the account's own email
      if (!(await sendCode(c, "login", u.email, u.contact_lang ?? u.lang))) return out("auth_error=CODE_LIMIT");
      return out("auth_step=code", await setPending(c, { kind: "login", email: u.email, lang: u.lang, via: p }));
    }
    await c.env.DB.prepare("UPDATE users SET last_login = ? WHERE id = ?").bind(Math.floor(Date.now() / 1000), u.id).run();
    return out(`auth_signed_in=${p}`, ...(await startSession(c, u.id)), await rememberDevice(c, u.id));
  }
  // No account yet: the page asks for the details; the account is made (and linked) by /auth/finish.
  return out("auth_step=details", await setPending(c, { kind: "signup", email: email!, lang: saved.lang, via: p, news: saved.news, first: who.first, last: who.last, link }));
};

/** A code to the email; true also when one is already on its way. */
async function sendCode(c: Ctx, kind: "login" | "signup", email: string, lang: string) {
  const err = await issueCode(c, kind, email, lang);
  return !err || ((await err.clone().json()) as { error: { code: string } }).error.code === "CODE_WAIT";
}

/** The member's linked accounts, and which providers are set up here at all. */
export const getLinks = signedIn(async (c, u) => {
  const r = await c.env.DB.prepare("SELECT provider, email FROM oauth_links WHERE user_id = ?").bind(u.id).all<{ provider: string; email: string | null }>();
  return json({ links: r.results.map((x) => ({ provider: x.provider, email: x.email })), ready: Object.fromEntries(PROVIDERS.map((p) => [p, ready(c.env, p)])) });
});

/** Unlink one. The email and its code always stay as a way in. */
export const unlink = signedIn(async (c, u, b) => {
  if (!isProvider(b.provider)) return fail("BAD_PROVIDER", "Unknown account type.", 400);
  await c.env.DB.prepare("DELETE FROM oauth_links WHERE user_id = ? AND provider = ?").bind(u.id, b.provider).run();
  return getLinks(c);
});

