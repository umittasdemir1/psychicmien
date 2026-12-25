-- 2026-12-25: paid memberships, Plus and Premium (docs/ABONELIK-PLAN.md). Whop charges the card; what a member has is
-- worked out here from what Whop says of the membership and its payments (api/src/membership.ts).

-- One row per Whop membership of the two plans, as last read from Whop. The newest live one is the member's.
CREATE TABLE memberships (
  id TEXT PRIMARY KEY,                     -- Whop mem_...
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  tier TEXT NOT NULL CHECK (tier IN ('plus', 'premium')),
  status TEXT NOT NULL,                    -- Whop's: 'active' | 'past_due' | 'canceled' | 'expired' | ...
  period_start INTEGER,                    -- the paid month (Unix seconds)
  period_end INTEGER,
  cancel_at_end INTEGER NOT NULL DEFAULT 0, -- 1 = it does not renew
  next_tier TEXT,                          -- the plan it moves to at the next payment, or NULL
  profile TEXT,                            -- JSON { name, love }: given once, used for every reading; emptied when it ends
  manage_url TEXT,                         -- Whop's page where the member changes the card
  next_credit_at INTEGER,                  -- when the cron looks at its readings next; 0 = now, NULL = nothing to give
  synced_at INTEGER NOT NULL,              -- last read from Whop
  created_at INTEGER NOT NULL
);
CREATE INDEX memberships_user ON memberships (user_id, status);
CREATE INDEX memberships_due ON memberships (next_credit_at);

-- What was charged for a membership. A month gives readings only while a payment of it stands (paid, not refunded).
CREATE TABLE membership_payments (
  id TEXT PRIMARY KEY,                     -- Whop pay_...
  membership_id TEXT NOT NULL,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  reason TEXT,                             -- Whop's billing_reason; 'variant_change' = the difference of an upgrade
  usd REAL NOT NULL,
  refunded REAL NOT NULL DEFAULT 0,        -- USD
  paid_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX membership_payments_of ON membership_payments (membership_id, paid_at);

-- The members' reading a month gives, one row per day it falls due. The key (membership, month, day) makes a second
-- giving impossible. Never two waiting at once (user's choice): one that falls due meanwhile is written as 'skipped'.
CREATE TABLE credits (
  id TEXT PRIMARY KEY,                     -- '<membership>:<period_start>:<day>', or 'hand:<random>' (given in the panel)
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  membership_id TEXT NOT NULL,
  tier TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('ready', 'used', 'skipped', 'ended')),
  given_at INTEGER NOT NULL,
  used_at INTEGER,
  order_id TEXT
);
CREATE UNIQUE INDEX credits_order ON credits (order_id) WHERE order_id IS NOT NULL;
CREATE INDEX credits_user ON credits (user_id, status);

-- What happened to a membership and its readings, and by whom ('whop', 'member', 'cron', 'panel').
CREATE TABLE membership_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  membership_id TEXT NOT NULL,
  at INTEGER NOT NULL,
  by TEXT NOT NULL,
  what TEXT NOT NULL,
  note TEXT
);
CREATE INDEX membership_log_of ON membership_log (membership_id, at);

-- The member's discount at checkout: a single-use Whop code made for that member, never shown as a coupon.
CREATE TABLE member_codes (
  whop_id TEXT PRIMARY KEY,                -- promo_...
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  percent INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);
CREATE INDEX member_codes_user ON member_codes (user_id, used_at);

-- The membership the buyer had when ordering: Premium goes first in the panel.
ALTER TABLE orders ADD COLUMN tier TEXT;

-- The automatic notification about a membership's reading (waiting, or a new one not added), switched in the panel.
INSERT INTO push_auto (kind, is_on) VALUES ('credit', 1);

-- The members' reading: a product of the catalogue so that orders, emails and the panel know its name, archived so that
-- it is never on the site, in search or in a cart. The price is never charged.
INSERT INTO products (id, status, price_cents, position, created_at, updated_at) VALUES (900001, 'archived', 1499, 0, unixepoch(), unixepoch());
INSERT INTO product_texts (product_id, lang, name, detail, description, updated_at) VALUES
  (900001, 'en', 'Compass Reading', 'Love, work, money and the road ahead', 'The reading written for WizyClub members: love, work and money, your path, what to watch out for and what to do.', unixepoch()),
  (900001, 'es', 'Lectura Brújula', 'Amor, trabajo, dinero y tu camino', 'La lectura escrita para los miembros de WizyClub: amor, trabajo y dinero, tu camino, de qué cuidarte y qué hacer.', unixepoch()),
  (900001, 'tr', 'Pusula Okuması', 'Aşk, iş, para ve önündeki yol', 'WizyClub üyelerine yazılan okuma: aşk, iş ve para, yolun, dikkat etmen gereken ve ne yapmalı.', unixepoch()),
  (900001, 'ar', 'قراءة البوصلة', 'الحب والعمل والمال والطريق أمامك', 'القراءة المكتوبة لأعضاء WizyClub: الحب، والعمل والمال، وطريقك، وما عليك الحذر منه، وما عليك فعله.', unixepoch()),
  (900001, 'ru', 'Чтение «Компас»', 'Любовь, работа, деньги и ваш путь', 'Чтение для участников WizyClub: любовь, работа и деньги, ваш путь, чего остерегаться и что делать.', unixepoch());
