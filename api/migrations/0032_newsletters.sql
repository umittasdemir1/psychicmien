-- 2026-12-26 (#26): newsletters written in the panel (WizyClub mode → Bülten), sent by the minute cron (api/src/newsletter.ts)
-- to the one list, subscribers.
CREATE TABLE newsletters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  texts TEXT NOT NULL,                      -- JSON { tr: { subject, title, body, button }, en: …, … }
  path TEXT NOT NULL DEFAULT '',            -- the page the button opens, without the language ("readings/?code=KIS25")
  audience TEXT NOT NULL DEFAULT 'all',     -- 'all' | 'members' | 'guests' | 'buyers' | 'test'
  lang TEXT,                                -- one language only; NULL: every language
  test_email TEXT,                          -- audience 'test': this address only; the row is deleted once sent
  send_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled', -- 'scheduled' | 'sent' | 'cancelled' | 'expired' (its coupon was over)
  cursor TEXT NOT NULL DEFAULT '',          -- the last subscribers.token taken (no address is kept here)
  sent INTEGER NOT NULL DEFAULT 0,
  failed INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX newsletters_due ON newsletters (status, send_at);
