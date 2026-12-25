/** Calls to Whop's API with the shop's key (WHOP_API_KEY). */
export const WHOP_API = "https://api.whop.com/api/v1";
export const WHOP_VERSION = "2026-12-16-2"; // the same as scripts/sync-whop.ts

export class WhopError extends Error {
  status: number;
  constructor(what: string, status: number, body: string) {
    super(`Whop ${what}: HTTP ${status} ${body.slice(0, 300)}`);
    this.status = status;
  }
}

/** Whop's answer, null when there is no such record; anything else that fails throws. */
export async function whop<T>(env: Env, method: "GET" | "POST" | "PATCH", path: string, body?: unknown): Promise<T | null> {
  const r = await fetch(WHOP_API + path, {
    method,
    headers: {
      authorization: `Bearer ${env.WHOP_API_KEY}`, accept: "application/json", "api-version-date": WHOP_VERSION,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(20_000),
  });
  if (r.status === 404 && method === "GET") return null;
  if (!r.ok) throw new WhopError(`${method} ${path.split("?")[0]}`, r.status, await r.text().catch(() => ""));
  return (await r.json()) as T;
}
