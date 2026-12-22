-- 2026-12-22 (owner): an ended coupon's code can be used again. A coupon row is now known by its own serial, Whop's
-- promo code id (`promo_…`, letters and digits, one per code ever made), not by the code a buyer types: the same code
-- may stand on several rows over time, at most one of them live (checked by the panel when a code is made).
-- member_coupons and coupon_hidden point at that serial. Rows and history are kept as they were.
PRAGMA defer_foreign_keys = on;

CREATE TABLE coupons_new (
  whop_id TEXT PRIMARY KEY,                -- promo_..., the row's serial
  code TEXT NOT NULL,                      -- upper-case, as members type it; not unique over time
  type TEXT NOT NULL,                      -- 'percent' | 'flat'
  amount REAL NOT NULL,
  currency TEXT,                           -- of a flat amount
  product_id INTEGER,                      -- only for this reading (Whop: one product); NULL = every reading
  expires_at INTEGER,                      -- NULL = no end; an ended campaign sets it to the end
  everyone INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  campaign_id INTEGER REFERENCES campaigns(id),
  stack INTEGER NOT NULL DEFAULT 1
);
INSERT INTO coupons_new (whop_id, code, type, amount, currency, product_id, expires_at, everyone, created_at, campaign_id, stack)
  SELECT whop_id, code, type, amount, currency, product_id, expires_at, everyone, created_at, campaign_id, stack FROM coupons;

CREATE TABLE member_coupons_new (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  whop_id TEXT NOT NULL REFERENCES coupons_new(whop_id) ON DELETE CASCADE,
  given_at INTEGER NOT NULL,
  used_at INTEGER,                         -- set by the webhook when an order of this member used it
  PRIMARY KEY (user_id, whop_id)
);
INSERT INTO member_coupons_new (user_id, whop_id, given_at, used_at)
  SELECT mc.user_id, c.whop_id, mc.given_at, mc.used_at FROM member_coupons mc JOIN coupons c ON c.code = mc.code;

CREATE TABLE coupon_hidden_new (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  whop_id TEXT NOT NULL REFERENCES coupons_new(whop_id) ON DELETE CASCADE,
  hidden_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, whop_id)
);
INSERT INTO coupon_hidden_new (user_id, whop_id, hidden_at)
  SELECT h.user_id, c.whop_id, h.hidden_at FROM coupon_hidden h JOIN coupons c ON c.code = h.code;

DROP TABLE coupon_hidden;
DROP TABLE member_coupons;
DROP TABLE coupons;
ALTER TABLE coupons_new RENAME TO coupons;
ALTER TABLE member_coupons_new RENAME TO member_coupons;
ALTER TABLE coupon_hidden_new RENAME TO coupon_hidden;
CREATE INDEX coupons_code ON coupons (code);
CREATE INDEX coupons_campaign ON coupons (campaign_id);
CREATE INDEX member_coupons_coupon ON member_coupons (whop_id);
