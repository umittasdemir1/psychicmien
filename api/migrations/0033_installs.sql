-- The installed app, counted once per device (#61): the first time it is opened as an app. `id` is a number the device
-- made up for itself; `user_id` only when a member is signed in there (emptied when the account is deleted).
CREATE TABLE installs (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,                      -- 'ios' | 'android' | 'mac' | 'desktop'
  lang TEXT NOT NULL DEFAULT 'en',
  user_id TEXT,
  at INTEGER NOT NULL
);
CREATE INDEX installs_user ON installs (user_id);
