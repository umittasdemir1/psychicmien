/**
 * Minimal Etsy Open API v3 client for public, API-key-only endpoints (adapted from the panel's src/lib/etsy/client.ts,
 * without OAuth). The key is sent as `keystring:shared_secret` (Etsy's required format) and never logged.
 */
const BASE = "https://api.etsy.com/v3/application";
const MAX_RETRIES = 3;
const MAX_WAIT_S = 30;

export interface EtsyPage<T> {
  count: number;
  results: T[];
}

function apiKey(): string {
  const key = process.env.ETSY_API_KEYSTRING?.trim();
  const secret = process.env.ETSY_SHARED_SECRET?.trim();
  if (!key || !secret) throw new Error("ETSY_API_KEYSTRING and ETSY_SHARED_SECRET must be set");
  return `${key}:${secret}`;
}

export async function etsyGet<T>(path: string, query: Record<string, string | number> = {}): Promise<T> {
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, String(v));
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { headers: { "x-api-key": apiKey(), accept: "application/json" }, redirect: "manual" });
    if (res.ok) return (await res.json()) as T;
    if (res.status === 429 && attempt < MAX_RETRIES) {
      const retryAfter = Number(res.headers.get("retry-after"));
      const wait = Math.min(MAX_WAIT_S, Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : 2 ** attempt);
      await new Promise((r) => setTimeout(r, wait * 1000));
      continue;
    }
    let msg = `Etsy API ${res.status} on ${path}`;
    try {
      const body = (await res.json()) as { error?: unknown };
      if (typeof body.error === "string") msg += `: ${body.error.slice(0, 200)}`;
    } catch {
      /* not JSON */
    }
    throw new Error(msg);
  }
}

/** Etsy returns titles and descriptions HTML-escaped ("&#39;", "&quot;"). From the panel's src/lib/etsy/text.ts. */
export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|quot|amp|apos|lt|gt|nbsp);/gi, (m, e: string) => {
    const k = e.toLowerCase();
    if (k.startsWith("#x")) return String.fromCodePoint(parseInt(k.slice(2), 16));
    if (k.startsWith("#")) return String.fromCodePoint(Number(k.slice(1)));
    return ({ quot: '"', amp: "&", apos: "'", lt: "<", gt: ">", nbsp: " " } as Record<string, string>)[k] ?? m;
  });
}
