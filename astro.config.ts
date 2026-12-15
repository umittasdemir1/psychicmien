import { defineConfig, fontProviders } from "astro/config";
import sitemap from "@astrojs/sitemap";
import { DEFAULT_LOCALE, LOCALES } from "./src/i18n/locales";

// The site is fully static: every page is built ahead of time and served from Cloudflare as static assets.
// Data that changes (Etsy listings, horoscopes) is written to src/data/ by the GitHub Actions jobs, which commit it
// and then deploy (.github/workflows/deploy.yml). Nothing here depends on the host.
export default defineConfig({
  site: process.env.SITE_URL ?? "https://wizyclub.com",
  output: "static",
  // One font, Mulish, downloaded at build time and served from the site itself: no request to Google from the visitor.
  // Mulish has no Arabic; the Arabic pages use the device's own Arabic font.
  fonts: [
    {
      provider: fontProviders.google(),
      name: "Mulish",
      cssVariable: "--font-sans",
      weights: ["400 800"],
      styles: ["normal"],
      subsets: ["latin", "latin-ext", "cyrillic"],
      fallbacks: ["system-ui", "sans-serif"],
    },
  ],
  trailingSlash: "ignore",
  i18n: {
    locales: [...LOCALES],
    defaultLocale: DEFAULT_LOCALE,
    routing: { prefixDefaultLocale: true, redirectToDefaultLocale: false },
  },
  integrations: [
    sitemap({
      i18n: {
        defaultLocale: DEFAULT_LOCALE,
        locales: Object.fromEntries(LOCALES.map((l) => [l, l])),
      },
    }),
  ],
});
