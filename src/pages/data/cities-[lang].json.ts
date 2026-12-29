// /data/cities-{lang}.json: the cities of the rising sign calculator (src/lib/cities.ts).
import type { APIRoute, GetStaticPaths } from "astro";
import { LOCALES, type Locale } from "../../i18n/locales";
import { citiesJson } from "../../lib/cities";

export const getStaticPaths = (() => LOCALES.map((lang) => ({ params: { lang } }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) =>
  new Response(citiesJson(params.lang as Locale), { headers: { "Content-Type": "application/json" } });
