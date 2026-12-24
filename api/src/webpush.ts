/**
 * Web Push, by hand on WebCrypto (no library): the message is encrypted for one device (RFC 8291, aes128gcm of RFC 8188)
 * and the request signed with the site's own key pair (VAPID, RFC 8292). The same file is in the panel's repo
 * (umittasdemir1/etsy, src/lib/push/webpush.ts): change both together.
 */
export interface Device { endpoint: string; p256dh: string; auth: string }
export interface Vapid { publicKey: string; privateKey: string; subject: string }
type Bytes = Uint8Array<ArrayBuffer>;

const enc = new TextEncoder();
const utf8 = (s: string): Bytes => new Uint8Array(enc.encode(s));
export const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const unb64u = (s: string): Bytes => {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};
const join = (...parts: Uint8Array[]): Bytes => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
};

/** Only the browsers' own push services may be called: a device's address comes from outside. */
const HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];
export function goodDevice(raw: unknown): Device | null {
  const s = raw as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null;
  const { endpoint } = s ?? {};
  const { p256dh, auth } = s?.keys ?? {};
  if (typeof endpoint !== "string" || endpoint.length > 1000 || typeof p256dh !== "string" || typeof auth !== "string") return null;
  try {
    const u = new URL(endpoint);
    if (u.protocol !== "https:" || u.port || !HOSTS.some((h) => h.test(u.hostname))) return null;
    if (unb64u(p256dh).length !== 65 || unb64u(auth).length !== 16) return null;
  } catch {
    return null;
  }
  return { endpoint, p256dh, auth };
}

async function hkdf(salt: Bytes, ikm: Bytes, info: Bytes, bytes: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, bytes * 8));
}

/** The body for one device: header (salt, record size, our one-time key) and one encrypted record. */
export async function encrypt(d: Device, text: string): Promise<Bytes> {
  const theirs = unb64u(d.p256dh);
  const pair = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair;
  const ours = new Uint8Array((await crypto.subtle.exportKey("raw", pair.publicKey)) as ArrayBuffer);
  const pub = await crypto.subtle.importKey("raw", theirs, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: pub } as unknown as Parameters<typeof crypto.subtle.deriveBits>[0], pair.privateKey, 256));
  const ikm = await hkdf(unb64u(d.auth), shared, join(utf8("WebPush: info\0"), theirs, ours), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, utf8("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, utf8("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, join(utf8(text), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, ours.length]), ours, sealed);
}

/** The Authorization header for one push service, good for 12 hours. */
export async function vapidHeader(endpoint: string, v: Vapid, now = Date.now()): Promise<string> {
  const pub = unb64u(v.publicKey);
  const key = await crypto.subtle.importKey(
    "jwk",
    { kty: "EC", crv: "P-256", x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)), d: v.privateKey, ext: true },
    { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"],
  );
  const part = (o: object) => b64u(utf8(JSON.stringify(o)));
  const head = `${part({ typ: "JWT", alg: "ES256" })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: v.subject })}`;
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, utf8(head)));
  return `vapid t=${head}.${b64u(sig)}, k=${v.publicKey}`;
}

export interface PushMessage {
  title: string;
  body: string;
  /** Path or address opened on a tap. */
  url: string;
  /** A large picture under the words (Android and computers; iPhones show none). */
  image?: string;
  /** The small picture beside the words, in place of the logo: all a closed notification shows. */
  icon?: string;
  /** What it is about, when a guest's browser keeps it for the header's bell; a member's stays only in the account. */
  keep?: string;
  /** A newer message with the same tag takes the older one's place on the phone. */
  tag?: string;
  id?: number | string;
  /** Its id in a member's bell on wizyclub.com, for the "read" button. */
  note?: string;
  lang?: string;
}
/** ok: the push service took it; gone: the device no longer exists (delete it); failed: anything else. */
export type PushResult = "ok" | "gone" | "failed";

export async function push(
  d: Device, m: PushMessage, v: Vapid,
  o: { ttl?: number; urgent?: boolean; fetchImpl?: typeof fetch; auth?: Map<string, Promise<string>> } = {},
): Promise<PushResult> {
  try {
    const origin = new URL(d.endpoint).origin;
    let auth = o.auth?.get(origin);
    if (!auth) { auth = vapidHeader(d.endpoint, v); o.auth?.set(origin, auth); }
    const r = await (o.fetchImpl ?? fetch)(d.endpoint, {
      method: "POST",
      headers: {
        authorization: await auth, "content-encoding": "aes128gcm", "content-type": "application/octet-stream",
        ttl: String(o.ttl ?? 86400), urgency: o.urgent ? "high" : "normal",
      },
      body: await encrypt(d, JSON.stringify(m)),
      signal: AbortSignal.timeout(10_000),
    });
    await r.body?.cancel();
    if (r.status === 404 || r.status === 410) return "gone";
    if (!r.ok) console.warn("push", r.status, origin);
    return r.ok ? "ok" : "failed";
  } catch (e) {
    console.warn("push", e instanceof Error ? e.name : "error");
    return "failed";
  }
}
