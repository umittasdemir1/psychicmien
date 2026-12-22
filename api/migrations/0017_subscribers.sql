-- 2026-12-22: the email list for people without an account (footer form). Double opt-in: a row is 'pending' until the
-- link in the confirmation email is opened ('on'); the unsubscribe link deletes the row (an unconfirmed one goes after
-- 30 days). Every yes/no is also a consents
-- row (kind 'news', user_id NULL), as for members. A member's own newsletter choice stays on users.news.
CREATE TABLE subscribers (
  email TEXT PRIMARY KEY,                  -- lower-cased
  lang TEXT NOT NULL,                      -- the site language they signed up in (emails are written in it)
  token TEXT NOT NULL UNIQUE,              -- in the confirm and unsubscribe links
  status TEXT NOT NULL DEFAULT 'pending',  -- 'pending' | 'on'
  created_at INTEGER NOT NULL,
  asked_at INTEGER NOT NULL,               -- the last confirmation email
  confirmed_at INTEGER
);
CREATE INDEX subscribers_status ON subscribers (status);
