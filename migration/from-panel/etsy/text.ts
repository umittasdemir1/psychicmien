/** Text helpers for Etsy API payloads (pure, no imports). */

/**
 * Etsy v3 returns text HTML-escaped ("&#39;", "&quot;") in listings and receipts (titles, descriptions, messages,
 * personalization answers); the shop and the emails show it plain.
 */
export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|quot|amp|apos|lt|gt|nbsp);/gi, (m, e: string) => {
    const k = e.toLowerCase();
    if (k.startsWith("#x")) return String.fromCodePoint(parseInt(k.slice(2), 16));
    if (k.startsWith("#")) return String.fromCodePoint(Number(k.slice(1)));
    return ({ quot: '"', amp: "&", apos: "'", lt: "<", gt: ">", nbsp: " " } as Record<string, string>)[k] ?? m;
  });
}
