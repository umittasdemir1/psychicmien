/**
 * Google Workspace from the command line (wizyclub.com: users, aliases, groups, Gmail settings, Drive, Calendar), as
 * the admin umit@wizyclub.com. OAuth "Desktop app" client of the Cloud project wizyclub-workspace (internal app),
 * with GOOGLE_WS_CLIENT_ID and GOOGLE_WS_CLIENT_SECRET in .env.local; the admin's consent once gives a refresh token,
 * kept as GOOGLE_WS_REFRESH_TOKEN in .env.local. Full scopes (user's choice, 2026-12-20).
 *
 *   npm run gws -- auth                                   once: open the link, allow, done
 *   npm run gws -- GET  https://admin.googleapis.com/admin/directory/v1/users?customer=my_customer
 *   npm run gws -- POST <url> '{"alias":"news@wizyclub.com"}'
 *   npm run gws -- PATCH|PUT|DELETE <url> [json]
 */
import { createServer } from "node:http";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";

const ENV = new URL("../.env.local", import.meta.url);
const SCOPES = [
  "https://www.googleapis.com/auth/admin.directory.user",
  "https://www.googleapis.com/auth/admin.directory.user.alias",
  "https://www.googleapis.com/auth/admin.directory.group",
  "https://www.googleapis.com/auth/admin.directory.group.member",
  "https://www.googleapis.com/auth/admin.directory.domain",
  "https://www.googleapis.com/auth/admin.directory.orgunit",
  "https://www.googleapis.com/auth/admin.directory.rolemanagement",
  "https://www.googleapis.com/auth/admin.directory.customer",
  "https://www.googleapis.com/auth/admin.reports.audit.readonly",
  "https://www.googleapis.com/auth/admin.reports.usage.readonly",
  "https://www.googleapis.com/auth/apps.groups.settings",
  "https://mail.google.com/",
  "https://www.googleapis.com/auth/gmail.settings.basic",
  "https://www.googleapis.com/auth/gmail.settings.sharing",
  "https://www.googleapis.com/auth/drive",
  "https://www.googleapis.com/auth/calendar",
];
const PORT = 8765;
const REDIRECT = `http://localhost:${PORT}`;

const need = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`${k} is not set in .env.local`);
  return v;
};

/** Writes or replaces KEY=value in .env.local, without printing it. */
function saveEnv(key: string, value: string) {
  const text = readFileSync(ENV, "utf8");
  const line = `${key}=${value}`;
  if (new RegExp(`^${key}=`, "m").test(text)) writeFileSync(ENV, text.replace(new RegExp(`^${key}=.*$`, "m"), line));
  else appendFileSync(ENV, `${text.endsWith("\n") ? "" : "\n"}${line}\n`);
}

async function auth() {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: need("GOOGLE_WS_CLIENT_ID"), redirect_uri: REDIRECT, response_type: "code", scope: SCOPES.join(" "),
    access_type: "offline", prompt: "consent", login_hint: "umit@wizyclub.com",
  }).toString();
  console.log(`Open this link and allow:\n\n${url}\n`);
  const code = await new Promise<string>((resolve) => {
    const server = createServer((req, res) => {
      const got = new URL(req.url ?? "/", REDIRECT).searchParams;
      res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
      res.end(got.get("code") ? "Tamam, bu sekmeyi kapatabilirsin." : `Olmadı: ${got.get("error") ?? "kod yok"}`);
      if (got.get("code")) { server.close(); resolve(got.get("code")!); }
    }).listen(PORT);
  });
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ code, client_id: need("GOOGLE_WS_CLIENT_ID"), client_secret: need("GOOGLE_WS_CLIENT_SECRET"), redirect_uri: REDIRECT, grant_type: "authorization_code" }),
  });
  const j = (await r.json()) as { refresh_token?: string; scope?: string; error?: string };
  if (!j.refresh_token) throw new Error(`No refresh token: ${j.error ?? r.status}`);
  saveEnv("GOOGLE_WS_REFRESH_TOKEN", j.refresh_token);
  console.log(`Saved GOOGLE_WS_REFRESH_TOKEN to .env.local (${j.scope?.split(" ").length ?? 0} scopes).`);
}

async function accessToken() {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ client_id: need("GOOGLE_WS_CLIENT_ID"), client_secret: need("GOOGLE_WS_CLIENT_SECRET"), refresh_token: need("GOOGLE_WS_REFRESH_TOKEN"), grant_type: "refresh_token" }),
  });
  const j = (await r.json()) as { access_token?: string; error?: string };
  if (!j.access_token) throw new Error(`Token refresh failed: ${j.error ?? r.status} (run: npm run gws -- auth)`);
  return j.access_token;
}

async function call(method: string, url: string, body?: string) {
  const r = await fetch(url, {
    method,
    headers: { authorization: `Bearer ${await accessToken()}`, ...(body ? { "content-type": "application/json" } : {}) },
    body,
  });
  const text = await r.text();
  console.log(r.status, text ? (() => { try { return JSON.stringify(JSON.parse(text), null, 2); } catch { return text; } })() : "");
  if (!r.ok) process.exitCode = 1;
}

const [cmd, url, body] = process.argv.slice(2);
if (cmd === "auth") await auth();
else if (["GET", "POST", "PATCH", "PUT", "DELETE"].includes(cmd ?? "") && url) await call(cmd!, url, body);
else {
  console.log("Usage: npm run gws -- auth | GET|POST|PATCH|PUT|DELETE <url> [json]");
  process.exitCode = 1;
}
