// /version.json: the live build's id (src/lib/build.ts), asked for by every page to notice it is an old copy.
import { BUILD } from "../lib/build";

export const GET = () => new Response(JSON.stringify({ build: BUILD }), { headers: { "content-type": "application/json" } });
