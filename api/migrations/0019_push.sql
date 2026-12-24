-- 2026-12-24: notifications on the phone or computer (Web Push). One row per browser that allowed them; a member's row
-- carries their id while they are signed in there (order news goes only to those). Sent by api/src/push.ts, managed in
-- the panel's WizyClub mode → Bildirimler.
CREATE TABLE push_subs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_id TEXT,
  lang TEXT NOT NULL,
  tz TEXT NOT NULL DEFAULT 'UTC',
  offers INTEGER NOT NULL DEFAULT 1,       -- sales, coupons, news
  sign TEXT,                               -- the daily horoscope's sign; NULL: not wanted
  next_daily INTEGER,                      -- when the next one is due (09:00 where the visitor lives)
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX push_subs_user ON push_subs (user_id);
CREATE INDEX push_subs_daily ON push_subs (next_daily);
-- A notification written (or picked) in the panel, or made by the sale switch. texts: {"en":{"title","body"},…}.
CREATE TABLE push_campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,                      -- 'sale' | 'coupon' | 'reading' | 'horoscope' | 'wizy' | 'news'
  texts TEXT NOT NULL,
  path TEXT NOT NULL DEFAULT '',           -- the page a tap opens, without the language
  audience TEXT NOT NULL DEFAULT 'all',    -- 'all' | 'members' | 'guests' | 'buyers' | 'test'
  lang TEXT,                               -- one language only; NULL: every language
  test_user TEXT,                          -- audience 'test': this member's devices only
  send_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled', -- 'scheduled' | 'sent' | 'cancelled'
  cursor INTEGER NOT NULL DEFAULT 0,       -- the last push_subs.id taken
  sent INTEGER NOT NULL DEFAULT 0,
  failed INTEGER NOT NULL DEFAULT 0,
  opened INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX push_campaigns_due ON push_campaigns (status, send_at);
-- The automatic ones, switched in the panel.
CREATE TABLE push_auto (kind TEXT PRIMARY KEY, is_on INTEGER NOT NULL);
INSERT INTO push_auto (kind, is_on) VALUES ('daily', 1), ('ready', 1), ('refund', 1), ('coupon', 1), ('sale', 0);
-- Each automatic one goes out once.
CREATE TABLE push_sent (key TEXT PRIMARY KEY, at INTEGER NOT NULL);
