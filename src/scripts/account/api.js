// Calls to the members API, with this browser's cookies (api.wizyclub.com is the same site as wizyclub.com), and every
// problem it answers as a plain sentence in the page's language.
import { API, has, t } from "./words.js";

/** GET without a body, POST with a JSON body (the API takes only JSON), or the method given (PUT, DELETE). Changes
 * use keepalive, so one sent as the page closes still arrives. A problem throws { code, info }. */
export async function api(path, body, method = body === undefined ? "GET" : "POST") {
  const r = await fetch(`${API}/${path}`, method === "GET"
    ? { credentials: "include" }
    : { method, credentials: "include", keepalive: true, ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) });
  let data = null;
  try { data = await r.json(); } catch { /* empty */ }
  if (!r.ok) throw Object.assign(new Error(data?.error?.message || ""), { code: data?.error?.code || `HTTP_${r.status}`, info: data?.error });
  return data;
}

/** A problem as words: the API's code in this language; no connection, our side, anything else. */
export function friendly(e) {
  if (!e || e.name === "TypeError" || !navigator.onLine) return t("err.NETWORK");
  if (e.code && has(`err.${e.code}`)) return t(`err.${e.code}`);
  if (/^HTTP_5|^INTERNAL$/.test(e.code || "")) return t("err.SERVER");
  if (e.code === "HTTP_429") return t("err.RATE_LIMITED");
  return t("err.OTHER");
}
