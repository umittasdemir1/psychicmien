// Secrets that may be missing (wrangler types only knows those in .dev.vars): set on the live Worker with
// `wrangler secret put`. Without TURNSTILE_SECRET the person check is skipped (local only).
interface Env {
  TURNSTILE_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  /** "1" only in api/.dev.vars (wrangler dev). */
  DEV?: string;
}
