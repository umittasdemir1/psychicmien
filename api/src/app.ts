/**
 * POST /app/open { id, kind, lang }: the site was opened as an installed app (src/scripts/site/app.js). A device tells it
 * once, and once more when a member has signed in on it. Counted for the panel (WizyClub mode → Bildirimler, Üyeler).
 */
import { currentUser } from "./auth.ts";
import { body, fail, json, limited, RATE_LIMITED, type Ctx } from "./http.ts";
import { langOf } from "./mails.ts";

export async function appOpened(c: Ctx) {
  if (await limited(c, "app", 5)) return RATE_LIMITED();
  const b = await body(c);
  if (typeof b.id !== "string" || !/^[0-9a-f-]{36}$/.test(b.id) || !["ios", "android", "mac", "desktop"].includes(b.kind as string)) return fail("BAD_REQUEST", "Which device?", 400);
  const u = await currentUser(c);
  await c.env.DB.prepare(`INSERT INTO installs (id, kind, lang, user_id, at) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (id) DO UPDATE SET user_id = COALESCE(excluded.user_id, installs.user_id)`)
    .bind(b.id, b.kind, langOf(b.lang), u?.id ?? null, Math.floor(Date.now() / 1000)).run();
  return json({ ok: true, member: !!u });
}
