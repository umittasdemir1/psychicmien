-- 2026-12-24: a member's latest daily horoscope as it was sent to their device, for the bell's list (api/src/notes.ts):
-- one row per member, written over each morning, shown for a day.
CREATE TABLE daily_notes (
  user_id TEXT PRIMARY KEY,
  sign TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  at INTEGER NOT NULL
);
