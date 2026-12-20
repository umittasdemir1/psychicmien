// /data/account-{lang}.json: the account screens' words (src/lib/account-data.ts).
import type { APIRoute, GetStaticPaths } from "astro";
import { LOCALES, type Locale } from "../../i18n/locales";
import { accountDataJson } from "../../lib/account-data";

export const getStaticPaths = (() => LOCALES.map((lang) => ({ params: { lang } }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) =>
  new Response(accountDataJson(params.lang as Locale), { headers: { "Content-Type": "application/json" } });
