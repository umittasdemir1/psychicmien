// /{lang}/manifest.webmanifest: the web app manifest, one per language, so Chrome and Android install the site as an
// app ("Yükle" / "Install app") that opens in the visitor's language, not only a home-screen shortcut.
import type { APIRoute } from "astro";
import { LOCALES, LOCALE_META, localePaths, type Locale } from "../../i18n/locales";
import { localeUrl } from "../../i18n/url";
import { useT } from "../../i18n/ui";
import { SITE } from "../../config/site";

export const getStaticPaths = localePaths;

export const GET: APIRoute = ({ params, site }) => {
  const lang = params.lang as Locale;
  const t = useT(lang);
  const manifest = {
    id: "/",
    name: SITE.name,
    short_name: SITE.name,
    description: t("seo.home.description"),
    lang: LOCALE_META[lang].tag,
    dir: LOCALE_META[lang].dir,
    start_url: localeUrl(lang),
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    // the site's own app, so a page can ask the browser whether it is installed (src/scripts/site/app.js)
    related_applications: LOCALES.map((l) => ({ platform: "webapp", url: new URL(`/${l}/manifest.webmanifest`, site).href })),
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
  return new Response(JSON.stringify(manifest), { headers: { "content-type": "application/manifest+json" } });
};
