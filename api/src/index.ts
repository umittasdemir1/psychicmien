/**
 * WizyClub members API on api.wizyclub.com (docs/plan/uyelik.md). Ported from Solimbic's accounts
 * (repo umittasdemir1/solimbic, handoff/psychicmien/README.md).
 *
 * Only the site may call it with cookies (and Whop its webhook, signed): CORS answers only https://wizyclub.com (and the local dev site under
 * `wrangler dev`), and every request that changes something must come from that origin (no cross-site forms).
 */
import { finish, human, login, logout, me, resend, resetCode, resetFinish, start, verify } from "./account.ts";
import { exportData } from "./export.ts";
import { appOpened } from "./app.ts";
import { getLinks, oauthBack, oauthStart, unlink } from "./oauth.ts";
import { fail, isLocal, json, type Ctx } from "./http.ts";
import {
  avatarPhoto, deleteAccount, deleteCode, saveProfile, setAvatar, setContact, setCurrency, setLang, setNews, setTwofa,
} from "./profile.ts";
import { acceptTerms, getAgreement, getAgreements } from "./agreements.ts";
import { forgetAnswers, getOrder, requestRefund } from "./orders.ts";
import { deleteFav, favPath, getStore, hideCoupon, mergeStore, putFav, setCart } from "./store.ts";
import { whopWebhook } from "./webhook.ts";
import { suggestUsername } from "./username.ts";
import { confirm, forgetUnconfirmed, leave, subscribe } from "./news.ts";
import { joinPartners, leavePartners } from "./partners.ts";
import { sendNewsletters } from "./newsletter.ts";
import { leaveWeekly, sendWeekly, setWeekly } from "./weekly.ts";
import { dreamChat } from "./dream.ts";
import { askReading, cancelMembership, changeMembership, getMembership, memberDiscount, membershipsDue, resumeMembership, startMembership, stayMember } from "./membership.ts";
import { askReminder, forgetReminders, reminderDone, sendReminders } from "./remind.ts";
import { forgetMarks, markNote, seeNotes } from "./notes.ts";
import { forgetPushSent, pushOpened, pushState, sendDue, subscribePush, unsubscribePush } from "./push.ts";

type Handler = (c: Ctx) => Promise<Response>;
const ROUTES: Record<string, Handler> = {
  "GET /me": me,
  "GET /me/export": exportData,
  "POST /human": human,
  "POST /auth/start": start,
  "POST /auth/verify": verify,
  "POST /auth/finish": finish,
  "POST /auth/resend": resend,
  "POST /auth/login": login,
  "POST /auth/reset/code": resetCode,
  "POST /auth/reset/finish": resetFinish,
  "POST /auth/logout": logout,
  "POST /profile": saveProfile,
  "GET /username/suggest": suggestUsername,
  "POST /account/avatar": setAvatar,
  "POST /account/news": setNews,
  "POST /account/weekly": setWeekly,
  "GET /weekly/leave": leaveWeekly,
  "POST /account/contact": setContact,
  "POST /account/twofa": setTwofa,
  "POST /account/lang": setLang,
  "POST /account/currency": setCurrency,
  "POST /account/delete/code": deleteCode,
  "POST /account/delete": deleteAccount,
  "GET /auth/google": oauthStart("google"),
  "GET /auth/google/callback": oauthBack("google"),
  "GET /auth/facebook": oauthStart("facebook"),
  "GET /auth/facebook/callback": oauthBack("facebook"),
  "GET /auth/microsoft": oauthStart("microsoft"),
  "GET /auth/microsoft/callback": oauthBack("microsoft"),
  "GET /account/links": getLinks,
  "GET /account/agreements": getAgreements,
  "GET /account/agreement": getAgreement,
  "GET /orders/one": getOrder,
  "POST /orders/refund": requestRefund,
  "POST /account/terms": acceptTerms,
  "POST /account/unlink": unlink,
  "GET /store": getStore,
  "POST /store/merge": mergeStore,
  "PUT /cart": setCart,
  "POST /cart/remind": askReminder,
  "POST /cart/remind/done": reminderDone,
  "POST /coupons/hide": hideCoupon,
  "POST /notes/seen": seeNotes,
  "POST /notes/mark": markNote,
  "POST /news/subscribe": subscribe,
  "GET /news/confirm": confirm,
  "GET /news/leave": leave,
  "POST /partners/join": joinPartners,
  "POST /partners/leave": leavePartners,
  "POST /dream": dreamChat,
  "POST /push/subscribe": subscribePush,
  "POST /push/state": pushState,
  "POST /push/unsubscribe": unsubscribePush,
  "POST /push/open": pushOpened,
  "POST /app/open": appOpened,
  "GET /membership": getMembership,
  "POST /membership/start": startMembership,
  "POST /membership/cancel": cancelMembership,
  "POST /membership/resume": resumeMembership,
  "POST /membership/stay": stayMember,
  "POST /membership/change": changeMembership,
  "POST /membership/reading": askReading,
  "POST /membership/discount": memberDiscount,
};

const DEV_ORIGINS = ["http://localhost:4321", "http://127.0.0.1:4321"];
const allowedOrigin = (c: Ctx, origin: string | null) => !!origin && (origin === c.env.SITE_ORIGIN || (isLocal(c) && DEV_ORIGINS.includes(origin)));

function cors(c: Ctx): Record<string, string> {
  const origin = c.req.headers.get("origin");
  if (!allowedOrigin(c, origin)) return {};
  return {
    "access-control-allow-origin": origin!,
    "access-control-allow-credentials": "true",
    "access-control-allow-headers": "content-type",
    "access-control-allow-methods": "GET, POST, PUT, DELETE",
    // the browser keeps the answer to its check (preflight) for 2 hours (Chrome's most), so changes cost one request
    "access-control-max-age": "7200",
    vary: "origin",
  };
}

async function route(c: Ctx): Promise<Response> {
  if (c.url.pathname === "/health") return json({ ok: true });
  if (c.req.method === "GET" && c.url.pathname.startsWith("/avatar/")) return avatarPhoto(c);
  // Whop's server, not a browser: no origin; it proves itself with its signature (webhook.ts)
  if (c.req.method === "POST" && c.url.pathname === "/webhooks/whop") return whopWebhook(c);
  // a mail app's one-click unsubscribe (RFC 8058): no origin, the token in the link is the proof
  if (c.req.method === "POST" && c.url.pathname === "/news/leave") return leave(c);
  if (c.req.method === "POST" && c.url.pathname === "/weekly/leave") return leaveWeekly(c);
  const path = c.url.pathname.replace(/\/+$/, "");
  // one reading on or off the favourites: /favorites/{product code}
  const fn = ROUTES[`${c.req.method} ${path}`] ?? (favPath(path) ? { PUT: putFav, DELETE: deleteFav }[c.req.method] : undefined);
  if (!fn) return fail("NOT_FOUND", "Unknown endpoint.", 404);
  // a change from anywhere but the site is refused (cross-site requests, forms posted from other pages)
  if (c.req.method !== "GET" && !allowedOrigin(c, c.req.headers.get("origin"))) return fail("BAD_ORIGIN", "Not allowed.", 403);
  // a body, when there is one, is JSON (PUT /favorites/{id} has none)
  const hasBody = c.req.method === "POST" || Number(c.req.headers.get("content-length") || 0) > 0 || c.req.headers.has("transfer-encoding");
  if (hasBody && !(c.req.headers.get("content-type") ?? "").startsWith("application/json")) return fail("BAD_REQUEST", "Send JSON.", 415);
  return fn(c);
}

export default {
  async fetch(req, env, ctx): Promise<Response> {
    const c: Ctx = { req, env, url: new URL(req.url), ctx };
    const h = cors(c);
    if (req.method === "OPTIONS") return new Response(null, { status: h["access-control-allow-origin"] ? 204 : 403, headers: h });
    let res: Response;
    try {
      res = await route(c);
    } catch (e) {
      console.error("api", c.req.method, c.url.pathname, e instanceof Error ? e.stack : String(e));
      res = fail("INTERNAL", "Something went wrong on our side.", 500);
    }
    for (const [k, v] of Object.entries(h)) res.headers.set(k, v);
    return res;
  },
  // every minute: the notifications that are due (push.ts); the members' readings that fall due (membership.ts)
  // each night (api/wrangler.jsonc triggers): the answers of orders older than 30 days are emptied; unconfirmed
  // newsletter addresses older than 30 days are deleted
  async scheduled(event, env, ctx) {
    if (event.cron === "* * * * *") {
      ctx.waitUntil(sendDue(env));
      ctx.waitUntil(sendNewsletters(env).catch((e) => console.error("sendNewsletters", e instanceof Error ? e.message : String(e))));
      ctx.waitUntil(sendWeekly(env).catch((e) => console.error("sendWeekly", e instanceof Error ? e.message : String(e))));
      ctx.waitUntil(sendReminders(env).catch((e) => console.error("sendReminders", e instanceof Error ? e.message : String(e))));
      ctx.waitUntil(membershipsDue(env).catch((e) => console.error("membershipsDue", e instanceof Error ? e.message : String(e))));
      return;
    }
    ctx.waitUntil(forgetPushSent(env).catch((e) => console.error("forgetPushSent", e instanceof Error ? e.message : String(e))));
    ctx.waitUntil(forgetMarks(env).catch((e) => console.error("forgetMarks", e instanceof Error ? e.message : String(e))));
    ctx.waitUntil(forgetAnswers(env));
    ctx.waitUntil(forgetReminders(env).catch((e) => console.error("forgetReminders", e instanceof Error ? e.message : String(e))));
    ctx.waitUntil(forgetUnconfirmed(env).catch((e) => console.error("forgetUnconfirmed", e instanceof Error ? e.message : String(e))));
  },
} satisfies ExportedHandler<Env>;
