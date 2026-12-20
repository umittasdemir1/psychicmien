// Not in api/wrangler.jsonc: DEV is "1" only under `npm run api:dev` (wrangler dev --var DEV:1), never on the live Worker.
interface Env {
  DEV?: string;
}
