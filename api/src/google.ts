/**
 * "Continue with Google" (UYELIK-PLAN 0.2), after Solimbic's OAuth (functions/api/[[path]].ts, lib/auth.ts there), with
 * PKCE added. Google tells us the member's verified email and name. Passwordless, so the verified email is enough:
 *   - an account with that Google account or that email → signed in (a code first only when the member chose a code
 *     every time);
 *   - no account → the page asks for the details (birth date required), with the name filled in from Google, and the
 *     account is made and linked by /auth/finish.
 * "Link" from the account window ties a Google account to the member signed in.
 * Redirect URI registered at Google: https://api.wizyclub.com/auth/google/callback
 */
import { cleanEmail, currentUser, issueCode, langIn, rememberDevice, setPending, startSession, USER_COLS, userByEmail, type User } from "./auth.ts";
import { cookieOf, fail, json, limited, secure, withCookie, type Ctx } from "./http.ts";
import { signedIn } from "./profile.ts";

export const PROVIDERS = ["google"] as const;
export type Provider = (typeof PROVIDERS)[number];
const ready = (env: Env) => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
const callbackUrl = (c: Ctx) => `${c.url.origin}/auth/google/callback`;
/** Only a path on the site: never another host. */
const safeBack = (raw: unknown) => (typeof raw === "string" && /^\/(?!\/)[^\s]*$/.test(raw) ? raw : "/");
const redirect = (to: string) => new Response(null, { status: 302, headers: { location: to, "cache-control": "no-store" } });
const b64url = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64urlJson = (part: string) =>
  JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((part.length + 3) % 4)), (ch) => ch.charCodeAt(0))));

type Saved = { back: string; link: string | null; news: boolean; lang: string; verifier: string };
const STATE_COOKIE = "oauth_state";

/** Off to Google, with a one-time state tied to this browser and a PKCE verifier kept here. */
export async function googleStart(c: Ctx) {
  const back = safeBack(c.url.searchParams.get("back"));
  const site = c.env.SITE_ORIGIN;
  const join = back.includes("?") ? "&" : "?";
  if (!ready(c.env)) return redirect(`${site}${back}${join}auth_error=NOT_READY`);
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
  const saved: Saved = { back, link, news: c.url.searchParams.get("news") === "1", lang: langIn(c.url.searchParams.get("lang")), verifier };
  await c.env.KV.put(`oauth:${state}`, JSON.stringify(saved), { expirationTtl: 600 });
  const q = new URLSearchParams({
    client_id: c.env.GOOGLE_CLIENT_ID!, redirect_uri: callbackUrl(c), response_type: "code", scope: "openid email profile", state,
    prompt: "select_account", code_challenge: challenge, code_challenge_method: "S256",
  });
  return withCookie(redirect(`https://accounts.google.com/o/oauth2/v2/auth?${q}`), `${STATE_COOKIE}=${state}; Path=/auth/google; Max-Age=600; HttpOnly${secure(c)}; SameSite=Lax`);
}

/** The code from Google's redirect, turned into the verified email and name; null when that fails. */
async function identity(c: Ctx, code: string, verifier: string) {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: c.env.GOOGLE_CLIENT_ID!, client_secret: c.env.GOOGLE_CLIENT_SECRET!, redirect_uri: callbackUrl(c), grant_type: "authorization_code", code_verifier: verifier }),
  }).catch(() => null);
  const j = r?.ok ? await r.json<{ id_token?: string }>().catch(() => null) : null;
  // The ID token came straight from Google over TLS (this request), so its claims can be read without the signature.
  const claims = j?.id_token ? b64urlJson(String(j.id_token).split(".")[1]) : null;
  if (!claims?.sub || !claims.email || claims.email_verified !== true || claims.aud !== c.env.GOOGLE_CLIENT_ID) return null;
  return { sub: String(claims.sub), email: String(claims.email).toLowerCase(), first: (claims.given_name as string) ?? null, last: (claims.family_name as string) ?? null };
}

const linkOwner = async (c: Ctx, sub: string) =>
  (await c.env.DB.prepare("SELECT user_id FROM oauth_links WHERE provider = 'google' AND subject = ?").bind(sub).first<{ user_id: string }>())?.user_id ?? null;

/** One Google account per member: a new one replaces the old. */
export function linkStatements(c: Ctx, userId: string, sub: string, email: string) {
  return [
    c.env.DB.prepare("DELETE FROM oauth_links WHERE user_id = ? AND provider = 'google' AND subject != ?").bind(userId, sub),
    c.env.DB.prepare("INSERT INTO oauth_links (provider, subject, user_id, email, linked_at) VALUES ('google', ?1, ?2, ?3, ?4) ON CONFLICT (provider, subject) DO UPDATE SET email = ?3")
      .bind(sub, userId, email, Math.floor(Date.now() / 1000)),
  ];
}

/** Back from Google. Every way out goes back to the page the member started on, with what happened in the address. */
export async function googleBack(c: Ctx) {
  const state = c.url.searchParams.get("state") || "";
  const saved = /^[0-9a-f]{32}$/.test(state) ? await c.env.KV.get<Saved>(`oauth:${state}`, "json") : null;
  const clear = `${STATE_COOKIE}=; Path=/auth/google; Max-Age=0; HttpOnly${secure(c)}; SameSite=Lax`;
  const back = `${c.env.SITE_ORIGIN}${safeBack(saved?.back)}`;
  const join = back.includes("?") ? "&" : "?";
  const out = (q: string, ...cookies: string[]) => withCookie(redirect(q ? `${back}${join}${q}` : back), clear, ...cookies);
  if (!saved || cookieOf(c.req, STATE_COOKIE) !== state) return out("auth_error=OAUTH_STATE");
  await c.env.KV.delete(`oauth:${state}`);
  const code = c.url.searchParams.get("code");
  if (!code) return out(""); // "Cancel" at Google: just go back
  const who = await identity(c, code, saved.verifier);
  const email = who ? cleanEmail(who.email) : null;
  if (!who || !email) return out("auth_error=OAUTH_FAILED");

  // Linking from the account window: tied to the member signed in, if no one else has this Google account.
  if (saved.link) {
    const u = await currentUser(c);
    if (!u || u.id !== saved.link) return out("auth_error=SIGNED_OUT");
    const owner = await linkOwner(c, who.sub);
    if (owner && owner !== u.id) return out("auth_error=LINK_TAKEN");
    await c.env.DB.batch(linkStatements(c, u.id, who.sub, email));
    return out("auth_linked=google");
  }

  // Signing in: the account this Google account is linked to, else the account with the same email.
  const owner = await linkOwner(c, who.sub);
  const u = owner ? await c.env.DB.prepare(`SELECT ${USER_COLS} FROM users u WHERE u.id = ?`).bind(owner).first<User>() : await userByEmail(c, email);
  if (u) {
    if (!owner) await c.env.DB.batch(linkStatements(c, u.id, who.sub, email)); // the same email: tied from now on
    if (u.twofa) {
      // the member asked for a code at every sign-in: it goes to the account's own email
      const err = await issueCode(c, "login", u.email, u.contact_lang ?? u.lang);
      if (err && ((await err.clone().json()) as { error: { code: string } }).error.code !== "CODE_WAIT") return out("auth_error=CODE_LIMIT");
      return out("auth_step=code", await setPending(c, { kind: "login", email: u.email, lang: u.lang, via: "google" }));
    }
    await c.env.DB.prepare("UPDATE users SET last_login = ? WHERE id = ?").bind(Math.floor(Date.now() / 1000), u.id).run();
    return out("auth_signed_in=google", ...(await startSession(c, u.id)), await rememberDevice(c, u.id));
  }
  // No account yet: the page asks for the details; the account is made (and linked) by /auth/finish.
  return out("auth_step=details", await setPending(c, { kind: "signup", email, lang: saved.lang, via: "google", news: saved.news, first: who.first, last: who.last, link: { p: "google", sub: who.sub, email } }));
}

/** The member's linked accounts, and whether Google sign-in is set up here at all. */
export const getLinks = signedIn(async (c, u) => {
  const r = await c.env.DB.prepare("SELECT provider, email FROM oauth_links WHERE user_id = ?").bind(u.id).all<{ provider: string; email: string | null }>();
  return json({ links: r.results.map((x) => ({ provider: x.provider, email: x.email })), ready: { google: ready(c.env) } });
});

/** Unlink Google. The email and its code always stay as a way in. */
export const unlink = signedIn(async (c, u, b) => {
  if (!PROVIDERS.includes(b.provider as Provider)) return fail("BAD_PROVIDER", "Unknown account type.", 400);
  await c.env.DB.prepare("DELETE FROM oauth_links WHERE user_id = ? AND provider = ?").bind(u.id, b.provider).run();
  return getLinks(c);
});

