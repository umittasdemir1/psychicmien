/**
 * Reads a D1 database through Cloudflare's D1 API (CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID), for the sync jobs.
 * Returns null when the keys are missing, so a job without them keeps the data already on disk.
 */
export const D1 = {
  /** The panel's database (psychicmien-panel): read only, for the reviewers' names. */
  panel: "ef02c0f3-f1b8-4aec-9a9c-22a1f79d483d",
  /** WizyClub's own database (wizyclub): the sale and coupons set in the panel's WizyClub mode. */
  wizyclub: "b2800947-4a1a-48ea-bd9f-25447a9e57ee",
} as const;

export async function d1Query<T>(database: string, sql: string, params: unknown[] = []): Promise<T[] | null> {
  const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const account = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  if (!token || !account) return null;
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/d1/database/${database}/query`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ sql, params }),
  });
  const body = (await res.json()) as { success?: boolean; result?: { results?: T[] }[] };
  if (!res.ok || !body.success) throw new Error(`D1 query: HTTP ${res.status}`);
  return body.result?.[0]?.results ?? [];
}
