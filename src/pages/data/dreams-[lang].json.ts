// /data/dreams-{lang}.json: the dream dictionary's names and addresses (src/lib/dream-data.ts).
import type { APIRoute, GetStaticPaths } from "astro";
import { LOCALES, type Locale } from "../../i18n/locales";
import { dreamIndexJson } from "../../lib/dream-data";

export const getStaticPaths = (() => LOCALES.map((lang) => ({ params: { lang } }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) =>
  new Response(dreamIndexJson(params.lang as Locale), { headers: { "Content-Type": "application/json" } });
