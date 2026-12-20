/**
 * WizyClub members API on api.wizyclub.com (docs/UYELIK-PLAN.md). Ported from Solimbic's accounts
 * (repo umittasdemir1/solimbic, handoff/psychicmien/README.md). Only https://wizyclub.com may call it with cookies.
 */
const json = (body: unknown, status = 200, headers: HeadersInit = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", ...headers } });

function cors(env: Env, req: Request): Record<string, string> {
  const origin = req.headers.get("origin");
  if (origin !== env.SITE_ORIGIN) return {};
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-credentials": "true",
    "access-control-allow-headers": "content-type",
    "access-control-allow-methods": "GET, POST, DELETE",
    "access-control-max-age": "600",
    vary: "origin",
  };
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const c = cors(env, req);
    if (req.method === "OPTIONS") return new Response(null, { status: c["access-control-allow-origin"] ? 204 : 403, headers: c });
    if (url.pathname === "/health") return json({ ok: true }, 200, c);
    return json({ error: { code: "NOT_FOUND", message: "Unknown endpoint" } }, 404, c);
  },
} satisfies ExportedHandler<Env>;
