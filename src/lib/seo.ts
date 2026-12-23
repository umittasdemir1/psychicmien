/**
 * schema.org structured data (JSON-LD) shared by the pages. Only types that search engines use: the site and its
 * owner (home), breadcrumbs, a reading (Product) and a sign's daily text (Article). No ratings yet: the reviews shown
 * were written on the shop's former marketplace, and Google's review rules forbid marking up ratings gathered on
 * another site (they stay visible on the page). The site's own reviews will be marked up when they come.
 */
import { SITE, SOCIAL } from "../config/site";
import { LOCALE_META, type Locale } from "../i18n/locales";
import { localeUrl } from "../i18n/url";

const abs = (site: URL | undefined, path: string) => new URL(path, site).href;

/** A search result shows about this much of a title and a description. */
const TITLE_MAX = 60, DESCRIPTION_MAX = 160;

/** The <title>: with the brand after it when both fit, else the title alone. */
export const pageTitle = (title: string) => {
  const full = `${title} | ${SITE.name}`;
  return title === SITE.name || [...full].length > TITLE_MAX ? title : full;
};

/** A description cut at a word where a search result would cut it. */
export const fitDescription = (text: string, max = DESCRIPTION_MAX) => {
  const chars = [...text];
  return chars.length <= max ? text : `${chars.slice(0, max - 1).join("").replace(/\s+\S*$/, "").replace(/[\s,;:.–-]+$/, "")}…`;
};

/** The site's owner, one id everywhere so every page's markup points at the same entity. */
export const orgId = (site: URL | undefined) => `${abs(site, "/")}#organization`;

export function organizationLd(site: URL | undefined) {
  const profiles = [...new Set(Object.values(SOCIAL).flatMap((a) => Object.values(a)))];
  return {
    "@type": "Organization",
    "@id": orgId(site),
    name: SITE.name,
    url: abs(site, "/"),
    logo: { "@type": "ImageObject", url: abs(site, "/images/logo-512.png"), width: 512, height: 512 },
    // the brand's own profiles only
    ...(profiles.length ? { sameAs: profiles } : {}),
  };
}

export function websiteLd(site: URL | undefined, lang: Locale, description: string) {
  return {
    "@type": "WebSite",
    "@id": `${abs(site, localeUrl(lang))}#website`,
    name: SITE.name,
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
