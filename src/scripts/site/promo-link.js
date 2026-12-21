// A discount code brought in a link (a campaign or an email: wizyclub.com/…?code=WINTER20, panel → İndirimler ve
// kuponlar). Any page keeps it for this visit (sessionStorage) and takes it out of the address; the checkout page
// applies it by itself when it fits the cart (checkout.js). Whop still checks the code at payment.
const KEY = "wz_code";
const CODE = /^[A-Za-z0-9_-]{3,40}$/;

try {
  const url = new URL(location.href);
  const code = url.searchParams.get("code")?.trim();
  if (code !== undefined) {
    if (code && CODE.test(code)) sessionStorage.setItem(KEY, code.toUpperCase());
    url.searchParams.delete("code");
    history.replaceState(history.state, "", url.pathname + (url.search === "?" ? "" : url.search) + url.hash);
  }
} catch {
  /* storage off: the code can still be typed at checkout */
}

/** The code this visit brought in a link, or null. */
export function promoLinkCode() {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}
