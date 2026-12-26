// /push/weekly-{lang}.json: the weekly horoscope email's texts (api/src/weekly.ts), by week (its Monday) and sign:
// { "2026-12-28": { "aries": { "title": "…", "general": "…", "love": "…", "work": "…" } } }.
import type { APIRoute, GetStaticPaths } from "astro";
import file from "../../data/horoscopes/weekly.json";
import { LOCALES } from "../../i18n/locales";

export const getStaticPaths = (() => LOCALES.map((lang) => ({ params: { lang } }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) =>
  new Response(JSON.stringify(Object.fromEntries((file.weeks as { week: string; texts: Record<string, unknown> }[]).map((w) => [w.week, w.texts[params.lang!] ?? {}]))), { headers: { "Content-Type": "application/json" } });
