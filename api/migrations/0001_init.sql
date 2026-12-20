-- WizyClub members (docs/UYELIK-PLAN.md). Schema after Solimbic's accounts (migrations 0003-0017 there), in one file.
-- Steps in between (codes sent, sign-in in progress, rate limits) live in KV with a lifetime, not here.

-- A member. Signed in with a 6-digit code sent by email; a password is optional (password_hash NULL = none).
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,              -- lower-cased
  created_at INTEGER NOT NULL,
  last_login INTEGER NOT NULL,
  lang TEXT NOT NULL DEFAULT 'en',         -- the site language the member last chose
  contact_lang TEXT,                       -- NULL = follow lang
  first_name TEXT,
  last_name TEXT,
  birth_date TEXT NOT NULL,                -- YYYY-MM-DD, required: members are 18 or older (UYELIK-PLAN 0.4)
  country TEXT,                            -- ISO 3166-1 alpha-2
  username TEXT,
  avatar TEXT,                             -- 'preset:<name>' | 'photo:<version>' | NULL
  password_hash TEXT,                      -- 'pbkdf2$<rounds>$<salt>$<hash>' | NULL
  twofa INTEGER NOT NULL DEFAULT 0,        -- with a password: 0 = code when needed, 1 = code every time
  news INTEGER NOT NULL DEFAULT 0,         -- newsletter: 1 only after the member chose it (proof in consents)
  currency TEXT                            -- the menu's currency choice, NULL = USD
);
CREATE UNIQUE INDEX users_username ON users (username);

-- A signed-in browser: the cookie holds a random token, only its SHA-256 is kept here, so signing out ends it.
CREATE TABLE auth_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX auth_sessions_user ON auth_sessions (user_id);

-- Accounts at Google (later Facebook, Microsoft) linked to a member.
CREATE TABLE oauth_links (
  provider TEXT NOT NULL,
  subject TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email TEXT,                              -- that account's email, to show which one is linked
  linked_at INTEGER NOT NULL,
  PRIMARY KEY (provider, subject)
);
CREATE UNIQUE INDEX oauth_links_user ON oauth_links (user_id, provider);

-- Favourites and the watchlist, by Etsy listing id.
CREATE TABLE member_items (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,                      -- 'fav' | 'watch'
  listing_id INTEGER NOT NULL,
  added_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, kind, listing_id)
);

-- Consent to email: every change is a new row, none is changed or deleted (proof). On account deletion the rows stay
-- with the email replaced by its hash, so an unsubscribe is still honoured.
CREATE TABLE consents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT,                            -- NULL after the account is deleted
  email_hash TEXT NOT NULL,                -- SHA-256 of the lower-cased email
  kind TEXT NOT NULL,                      -- 'news'
  granted INTEGER NOT NULL,                -- 1 = yes, 0 = withdrawn
  lang TEXT NOT NULL,
  text_version TEXT NOT NULL,              -- which wording the member saw
  at INTEGER NOT NULL
);
CREATE INDEX consents_user ON consents (user_id);
CREATE INDEX consents_email ON consents (email_hash);
