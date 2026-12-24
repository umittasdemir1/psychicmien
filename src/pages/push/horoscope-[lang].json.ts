// /push/horoscope-{lang}.json: the opening of each sign's daily horoscope, for the morning notification (api/src/push.ts):
// { "2026-12-24": { "aries": "…" } }. Not under /data/, whose files browsers keep for good.
import type { APIRoute, GetStaticPaths } from "astro";
import { LOCALES, type Locale } from "../../i18n/locales";
import { horoscopeOpenings } from "../../lib/horoscopes";

export const getStaticPaths = (() => LOCALES.map((lang) => ({ params: { lang } }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) =>
  new Response(JSON.stringify(horoscopeOpenings(params.lang as Locale)), { headers: { "Content-Type": "application/json" } });
