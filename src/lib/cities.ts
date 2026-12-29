// /data/cities-{lang}.json: the cities of the rising sign calculator in a language, largest first (src/data/cities.json, made from
// GeoNames by scripts/make-cities.mjs). Loaded only when somebody comes to the place of birth.
import file from "../data/cities.json";
import type { Locale } from "../i18n/locales";
import { hashedUrl } from "./hashed";

type Row = [name: string, country: string, latitude: number, longitude: number, zone: number, own: Partial<Record<Locale, string>> | 0, region?: string];
const { zones, cities } = file as unknown as { zones: string[]; cities: Row[] };
const cache = new Map<Locale, string>();

/** Each: name, the international name when it is another (0 when not), country, latitude, longitude, zone, region where two share a name. */
export function citiesJson(lang: Locale) {
  let json = cache.get(lang);
  if (!json) {
    json = JSON.stringify({ source: "GeoNames, https://www.geonames.org/, CC BY 4.0; shortened", zones, cities: cities.map(([name, country, lat, lon, zone, own, region]) => { const here = own ? own[lang] : undefined; return [here ?? name, here ? name : 0, country, lat, lon, zone, ...(region ? [region] : [])]; }) });
    cache.set(lang, json);
  }
  return json;
}
export const citiesUrl = (lang: Locale) => hashedUrl(`/data/cities-${lang}.json`, citiesJson(lang));
