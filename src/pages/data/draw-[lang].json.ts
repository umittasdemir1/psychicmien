// /data/draw-{lang}.json: what the free tarot draw says (src/lib/draw.ts).
import type { APIRoute, GetStaticPaths } from "astro";
import { LOCALES, type Locale } from "../../i18n/locales";
import { drawJson } from "../../lib/draw";

export const getStaticPaths = (() => LOCALES.map((lang) => ({ params: { lang } }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) =>
  new Response(drawJson(params.lang as Locale), { headers: { "Content-Type": "application/json" } });
