// /data/saved-{lang}.json: the readings for favorites, the watchlist and the header search (src/lib/saved-data.ts).
import type { APIRoute, GetStaticPaths } from "astro";
import { LOCALES, type Locale } from "../../i18n/locales";
import { savedDataJson } from "../../lib/saved-data";

export const getStaticPaths = (() => LOCALES.map((lang) => ({ params: { lang } }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) =>
  new Response(savedDataJson(params.lang as Locale), { headers: { "Content-Type": "application/json" } });
