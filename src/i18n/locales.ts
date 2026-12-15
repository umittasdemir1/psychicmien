export const LOCALES = ["en", "es", "tr", "ar", "ru"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

export interface LocaleMeta {
  /** Name of the language in that language, for the language switcher. */
  name: string;
  dir: "ltr" | "rtl";
  /** BCP 47 tag for <html lang>, hreflang and Intl date formatting. */
  tag: string;
  /** Region whose round flag stands for the language in the menu (public/images/flags/). */
  flag: string;
}

export const LOCALE_META: Record<Locale, LocaleMeta> = {
  en: { name: "English", dir: "ltr", tag: "en", flag: "US" },
  es: { name: "Español", dir: "ltr", tag: "es", flag: "ES" },
  tr: { name: "Türkçe", dir: "ltr", tag: "tr", flag: "TR" },
  ar: { name: "العربية", dir: "rtl", tag: "ar", flag: "SA" },
  ru: { name: "Русский", dir: "ltr", tag: "ru", flag: "RU" },
};

export const isLocale = (v: unknown): v is Locale => typeof v === "string" && (LOCALES as readonly string[]).includes(v);

/** getStaticPaths helper for pages under src/pages/[lang]/. */
export const localePaths = () => LOCALES.map((lang) => ({ params: { lang } }));
