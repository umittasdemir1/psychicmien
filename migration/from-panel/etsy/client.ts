import type { RawListing, RawMe, RawPaged, RawPayment, RawReceipt, RawReview, RawShop } from "./types";

export const ETSY_API_BASE = "https://api.etsy.com/v3/application";
/** Hosts documented as equivalent in the Request Standards guide [S5]. */
export const ETSY_API_HOSTS = new Set(["api.etsy.com", "openapi.etsy.com"]);

export interface ReceiptQuery {
  limit?: number;
  offset?: number;
  minLastModified?: number;
  minCreated?: number;
  maxCreated?: number;
  sortOn?: "created" | "updated" | "receipt_id";
  sortOrder?: "asc" | "desc";
  maxLastModified?: number;
  wasPaid?: boolean;
  wasShipped?: boolean;
  wasCanceled?: boolean;
}

export interface ListingQuery {
  state?: "active" | "inactive" | "sold_out" | "draft" | "expired";
  limit?: number;
  offset?: number;
  /** Associations returned in the same response (no extra request), e.g. ["Images"]. */
  includes?: ("Images" | "Inventory" | "Personalization" | "Videos" | "Shop" | "Shipping" | "User" | "Translations")[];
}

/**
 * Read-only surface used by the app. Write operations are intentionally absent;
 * they will be added behind ENABLE_ETSY_WRITES with owner review (Phase E).
 */
export interface EtsyClient {
  readonly mode: "demo" | "live";
  getMe(): Promise<RawMe>;
  getShop(shopId: number): Promise<RawShop>;
  getShopReceipts(shopId: number, q?: ReceiptQuery): Promise<RawPaged<RawReceipt>>;
  getShopReceipt(shopId: number, receiptId: number): Promise<RawReceipt>;
  getListingsByShop(shopId: number, q?: ListingQuery): Promise<RawPaged<RawListing>>;
  getReviewsByShop(shopId: number, q?: { limit?: number; offset?: number }): Promise<RawPaged<RawReview>>;
  getShopPaymentByReceiptId(shopId: number, receiptId: number): Promise<RawPaged<RawPayment>>;
}

export class EtsyApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "EtsyApiError";
  }
}

export interface RateLimitSnapshot {
  limitPerSecond: number | null;
  remainingThisSecond: number | null;
  limitPerDay: number | null;
  remainingToday: number | null;
  observedAt: Date;
}

export interface HttpClientOptions {
  apiKeystring: string;
  sharedSecret: string;
  /** Returns a valid "<user_id>.<token>" access token, refreshing if needed. */
  getAccessToken: () => Promise<string>;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  maxRetries?: number;
  maxRetryWaitSeconds?: number;
  onRateLimit?: (s: RateLimitSnapshot) => void;
}

const numHeader = (h: Headers, name: string): number | null => {
  const v = h.get(name);
  if (v === null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

export class HttpEtsyClient implements EtsyClient {
  readonly mode = "live" as const;
  private readonly fetchImpl: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(private readonly opts: HttpClientOptions) {
    this.fetchImpl = opts.fetchImpl ?? fetch;
    this.sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  }

  /** Validates that a URL (e.g. a webhook resource_url) points at the Etsy API before calling it. */
  static assertEtsyApiUrl(raw: string): URL {
    const u = new URL(raw);
    if (u.protocol !== "https:" || !ETSY_API_HOSTS.has(u.hostname) || u.port !== "" || u.username || u.password) {
      throw new Error("Refusing non-Etsy API URL");
    }
    if (!u.pathname.startsWith("/v3/application/")) throw new Error("Refusing unexpected Etsy API path");
    return u;
  }

  async request<T>(path: string, query: Record<string, string | number | boolean | undefined> = {}): Promise<T> {
    const url = new URL(ETSY_API_BASE + path);
    for (const [k, v] of Object.entries(query)) if (v !== undefined) url.searchParams.set(k, String(v));
    HttpEtsyClient.assertEtsyApiUrl(url.toString());

    const maxRetries = this.opts.maxRetries ?? 3;
    const maxWait = this.opts.maxRetryWaitSeconds ?? 30;
    for (let attempt = 0; ; attempt++) {
      const token = await this.opts.getAccessToken();
      const res = await this.fetchImpl(url, {
        method: "GET",
        headers: {
          "x-api-key": `${this.opts.apiKeystring}:${this.opts.sharedSecret}`,
          authorization: `Bearer ${token}`,
          accept: "application/json",
        },
        // Workers reject redirect: "error"; "manual" leaves a 3xx as a non-ok response, which is treated as a failure.
        redirect: "manual",
        cache: "no-store",
      });
      this.opts.onRateLimit?.({
        limitPerSecond: numHeader(res.headers, "x-limit-per-second"),
        // The guide spells this header "x-remaining-this-secon"; accept both spellings.
        remainingThisSecond:
          numHeader(res.headers, "x-remaining-this-second") ?? numHeader(res.headers, "x-remaining-this-secon"),
        limitPerDay: numHeader(res.headers, "x-limit-per-day"),
        remainingToday: numHeader(res.headers, "x-remaining-today"),
        observedAt: new Date(),
      });

      if (res.ok) return (await res.json()) as T;

      const retryAfter = numHeader(res.headers, "retry-after") ?? undefined;
      if (res.status === 429 && attempt < maxRetries) {
        const base = retryAfter ?? 2 ** attempt;
        const wait = Math.min(maxWait, base) + Math.random() * 0.25 * (attempt + 1);
        await this.sleep(wait * 1000);
        continue;
      }
      // Never include request headers or tokens in errors.
      let message = `Etsy API ${res.status}`;
      try {
        const body = (await res.json()) as { error?: unknown };
        if (typeof body.error === "string") message += `: ${body.error.slice(0, 200)}`;
      } catch {
        /* ignore non-JSON bodies */
      }
      throw new EtsyApiError(res.status, message, retryAfter);
    }
  }

  getMe() {
    return this.request<RawMe>("/users/me");
  }
  getShop(shopId: number) {
    return this.request<RawShop>(`/shops/${encodeURIComponent(shopId)}`);
  }
  getShopReceipts(shopId: number, q: ReceiptQuery = {}) {
    return this.request<RawPaged<RawReceipt>>(`/shops/${encodeURIComponent(shopId)}/receipts`, {
      limit: q.limit,
      offset: q.offset,
      min_last_modified: q.minLastModified,
      min_created: q.minCreated,
      max_created: q.maxCreated,
      sort_on: q.sortOn,
      sort_order: q.sortOrder,
      max_last_modified: q.maxLastModified,
      was_paid: q.wasPaid,
      was_shipped: q.wasShipped,
      was_canceled: q.wasCanceled,
    });
  }
  getShopReceipt(shopId: number, receiptId: number) {
    return this.request<RawReceipt>(`/shops/${encodeURIComponent(shopId)}/receipts/${encodeURIComponent(receiptId)}`);
  }
  getReviewsByShop(shopId: number, q: { limit?: number; offset?: number } = {}) {
    return this.request<RawPaged<RawReview>>(`/shops/${encodeURIComponent(shopId)}/reviews`, { limit: q.limit, offset: q.offset });
  }
  getShopPaymentByReceiptId(shopId: number, receiptId: number) {
    return this.request<RawPaged<RawPayment>>(`/shops/${encodeURIComponent(shopId)}/receipts/${encodeURIComponent(receiptId)}/payments`);
  }
  getListingsByShop(shopId: number, q: ListingQuery = {}) {
    return this.request<RawPaged<RawListing>>(`/shops/${encodeURIComponent(shopId)}/listings`, {
      state: q.state,
      limit: q.limit,
      offset: q.offset,
      includes: q.includes?.length ? q.includes.join(",") : undefined,
    });
  }
}

/**
 * Bounded offset pagination. Stops on a short page, on reaching `count`, or at `maxPages`.
 * Callers must dedupe by stable ID — offset pages can shift while records change.
 */
export async function paginate<T>(
  fetchPage: (offset: number, limit: number) => Promise<RawPaged<T>>,
  { pageSize = 100, maxPages = 20 }: { pageSize?: number; maxPages?: number } = {},
): Promise<{ items: T[]; truncated: boolean }> {
  const items: T[] = [];
  for (let page = 0; page < maxPages; page++) {
    const res = await fetchPage(page * pageSize, pageSize);
    const results = Array.isArray(res.results) ? res.results : [];
    items.push(...results);
    const count = typeof res.count === "number" ? res.count : null;
    if (results.length < pageSize || (count !== null && items.length >= count)) return { items, truncated: false };
  }
  return { items, truncated: true };
}
