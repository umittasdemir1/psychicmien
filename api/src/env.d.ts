// Not in api/wrangler.jsonc: DEV is "1" only under `npm run api:dev` (wrangler dev --var DEV:1), never on the live Worker.
interface Env {
  DEV?: string;
  /** The panel's address, for the "Panelde aç" link in the shop's emails (a secret: kept out of this public repo). */
  PANEL_ORIGIN?: string;
}
