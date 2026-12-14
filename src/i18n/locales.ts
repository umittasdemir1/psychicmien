export const LOCALES = ["en", "es", "tr", "ar", "ru"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

export interface LocaleMeta {
  /** Name of the language in that language, for the language switcher. */
  name: string;
  dir: "ltr" | "rtl";
  /** BCP 47 tag for <html lang>, hreflang and Intl date formatting. */
  tag: string;
}

export const LOCALE_META: Record<Locale, LocaleMeta> = {
  en: { name: "English", dir: "ltr", tag: "en" },
  es: { name: "Español", dir: "ltr", tag: "es" },
  tr: { name: "Türkçe", dir: "ltr", tag: "tr" },
  ar: { name: "العربية", dir: "rtl", tag: "ar" },
  ru: { name: "Русский", dir: "ltr", tag: "ru" },
};

export const isLocale = (v: unknown): v is Locale => typeof v === "string" && (LOCALES as readonly string[]).includes(v);

/** getStaticPaths helper for pages under src/pages/[lang]/. */
export const localePaths = () => LOCALES.map((lang) => ({ params: { lang } }));
