// The address the share button gives (scripts/share.js): the reading's own, the partner's name when the visitor is one (#36,
// `?a=`), and that it came from the button (`utm_source=share`, read by site/source.js). No page needed: api/tests checks it.
export function shareLink(address, partner, medium = "") {
  const url = new URL(address);
  if (partner) url.searchParams.set("a", partner);
  url.searchParams.set("utm_source", "share");
  if (medium) url.searchParams.set("utm_medium", medium);
  return url.href;
}

/** Where each network takes a link to share. */
export function shareTargets(address, partner, text, image) {
  const to = (base, q) => `${base}?${Object.entries(q).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&")}`;
  const link = (network) => shareLink(address, partner, network);
  return {
    whatsapp: to("https://wa.me/", { text: `${text}\n${link("whatsapp")}` }),
    pinterest: to("https://www.pinterest.com/pin/create/button/", { url: link("pinterest"), media: image, description: text }),
    x: to("https://x.com/intent/post", { text, url: link("x") }),
    telegram: to("https://t.me/share/url", { url: link("telegram"), text }),
  };
}
