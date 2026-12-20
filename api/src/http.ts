/** Answers, cookies and the per-IP rate limit, after Solimbic (functions/api/[[path]].ts, lib/session.ts). */

export type Ctx = { req: Request; env: Env; url: URL; ctx: ExecutionContext };

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

/** Every error is `{ error: { code, message, ...extra } }`; the page shows its own words for the code. */
export const fail = (code: string, message: string, status: number, extra: object = {}) => json({ error: { code, message, ...extra } }, status);

export const withCookie = (res: Response, ...cookies: string[]) => {
  for (const k of cookies) res.headers.append("set-cookie", k);
  return res;
};

export const cookieOf = (req: Request, name: string) =>
  (req.headers.get("cookie") ?? "").split(/;\s*/).find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1) || null;

/**
 * Running under `wrangler dev` (DEV=1 comes only from the git-ignored api/.dev.vars, never on the live Worker): codes
 * go to the terminal, never by email, and cookies are not Secure (plain http). wrangler dev shows the live host in
 * request.url, so the host cannot tell.
 */
export const isLocal = (c: Ctx) => c.env.DEV === "1";

/** Cookies are Secure on the live API; locally (plain http) the browser would drop them. */
export const secure = (c: Ctx) => (isLocal(c) ? "" : "; Secure");

const enc = new TextEncoder();
const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
export const sha256 = async (text: string) => hex(await crypto.subtle.digest("SHA-256", enc.encode(text)));

/** The day in Türkiye (UTC+3): the day key of the daily code cap. */
export const istanbulDay = (now = Date.now()) => new Date(now + 3 * 3600 * 1000).toISOString().slice(0, 10);

/** Short-lived keyed hash of the client IP; the raw IP is never stored. */
export async function ipKey(c: Ctx) {
  const ip = c.req.headers.get("cf-connecting-ip") ?? "unknown";
  return (await sha256(`${c.env.SESSION_SECRET}|${istanbulDay()}|${ip}`)).slice(0, 24);
}

/** Coarse per-IP burst limit (KV counters are approximate by nature). */
export async function limited(c: Ctx, bucket: string, perMinute: number) {
  const k = `rl:${bucket}:${await ipKey(c)}:${Math.floor(Date.now() / 60000)}`;
  const n = Number((await c.env.KV.get(k)) ?? 0);
  if (n >= perMinute) return true;
  await c.env.KV.put(k, String(n + 1), { expirationTtl: 120 });
  return false;
}

export const RATE_LIMITED = () => fail("RATE_LIMITED", "Too many requests. Wait a minute.", 429);

/** The JSON body, or {} when there is none or it does not parse. */
export const body = async (c: Ctx): Promise<Record<string, unknown>> => {
  const b = await c.req.json().catch(() => null);
  return b && typeof b === "object" && !Array.isArray(b) ? (b as Record<string, unknown>) : {};
};
