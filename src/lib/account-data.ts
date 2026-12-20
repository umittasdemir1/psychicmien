// The account screens' words for the browser (src/i18n/account.ts), one small JSON file per language
// (src/pages/data/account-[lang].json.ts), with the brand's name filled in. Fetched only when the screens load.
import { ACCOUNT_WORDS } from "../i18n/account";
import type { Locale } from "../i18n/locales";
import { SITE } from "../config/site";
import { hashedUrl } from "./hashed";

export const accountDataJson = (lang: Locale) =>
  JSON.stringify(Object.fromEntries(Object.entries(ACCOUNT_WORDS[lang]).map(([k, v]) => [k, v.replaceAll("{brand}", SITE.name)])));

export const accountDataUrl = (lang: Locale) => hashedUrl(`/data/account-${lang}.json`, accountDataJson(lang));
