// /data/legal-{lang}.json: the legal texts, the boxes' sentences and the agreement document's words (src/lib/legal-data.ts).
import type { APIRoute, GetStaticPaths } from "astro";
import { LOCALES, type Locale } from "../../i18n/locales";
import { legalDataJson } from "../../lib/legal-data";

export const getStaticPaths = (() => LOCALES.map((lang) => ({ params: { lang } }))) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ params }) =>
  new Response(await legalDataJson(params.lang as Locale), { headers: { "Content-Type": "application/json" } });
