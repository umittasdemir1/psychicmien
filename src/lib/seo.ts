/**
 * schema.org structured data (JSON-LD) shared by the pages. Only types that search engines use: the site and its
 * owner (home), breadcrumbs, a reading (Product) and a sign's daily text (Article). No ratings: the reviews come from
 * Etsy, and Google's review rules forbid marking up ratings gathered on another site (they stay visible on the page).
 */
import { SITE } from "../config/site";
import { LOCALE_META, type Locale } from "../i18n/locales";
import { localeUrl } from "../i18n/url";

const abs = (site: URL | undefined, path: string) => new URL(path, site).href;

/** The site's owner, one id everywhere so every page's markup points at the same entity. */
export const orgId = (site: URL | undefined) => `${abs(site, "/")}#organization`;

export function organizationLd(site: URL | undefined) {
  return {
    "@type": "Organization",
    "@id": orgId(site),
    name: SITE.name,
    alternateName: SITE.etsyShopName,
    url: abs(site, "/"),
    logo: { "@type": "ImageObject", url: abs(site, "/images/logo-512.png"), width: 512, height: 512 },
    sameAs: [SITE.etsyShopUrl, ...SITE.profiles],
  };
}

export function websiteLd(site: URL | undefined, lang: Locale, description: string) {
  return {
    "@type": "WebSite",
    "@id": `${abs(site, localeUrl(lang))}#website`,
    name: SITE.name,
    alternateName: SITE.etsyShopName,
    url: abs(site, localeUrl(lang)),
    description,
    inLanguage: LOCALE_META[lang].tag,
    publisher: { "@id": orgId(site) },
  };
}

/** Breadcrumbs as shown on the page: [name, site-relative path or null for the page itself]. */
export function breadcrumbLd(site: URL | undefined, items: { name: string; href: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: abs(site, it.href) })),
  };
}

/** One <script type="application/ld+json"> body holding several items. */
export const ldGraph = (...items: object[]) => JSON.stringify({ "@context": "https://schema.org", "@graph": items });
