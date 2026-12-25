-- 2026-12-25 (#75): a fixed price in every currency we sell in (US dollar, Turkish lira, euro, pound, Saudi riyal), set in
-- the panel. The buyer's country says which one is charged (src/config/pay.ts in the site). `price_cents` stays the
-- dollar price; the others are JSON of plain amounts: {"TRY":299,"EUR":7.9,"GBP":6.9,"SAR":35}. A currency is sold in
-- only once every active reading and both memberships have a price in it.
ALTER TABLE products ADD COLUMN prices TEXT;

-- What a flat sale or coupon takes off in the other currencies, in the same shape (`amount` is the dollars; a percent needs none).
ALTER TABLE sales ADD COLUMN amounts TEXT;
ALTER TABLE campaigns ADD COLUMN amounts TEXT;
ALTER TABLE coupon_rules ADD COLUMN amounts TEXT;

-- The memberships' monthly prices, in all currencies.
CREATE TABLE tier_prices (
  tier TEXT PRIMARY KEY,                   -- 'plus' | 'premium'
  prices TEXT NOT NULL,                    -- JSON, with "USD"
  updated_at INTEGER NOT NULL
);
INSERT INTO tier_prices (tier, prices, updated_at) VALUES
  ('plus', '{"USD":14.99}', unixepoch()),
  ('premium', '{"USD":27.99}', unixepoch());

-- Whop's plan of a membership in one currency, written by the site's sync job. An old one stays, retired, for the
-- members who joined on it: the API must still know which membership it is.
CREATE TABLE tier_plans (
  plan_id TEXT PRIMARY KEY,                -- Whop plan_...
  tier TEXT NOT NULL,
  currency TEXT NOT NULL,                  -- 'USD', 'TRY', ...
  price REAL NOT NULL,
  retired_at INTEGER,
  created_at INTEGER NOT NULL
);

-- A flat coupon in the other currencies. Whop's flat code belongs to one currency and no two codes share a name, so
-- WELCOME5 (dollars) has WELCOME5TRY, WELCOME5EUR, ... beside it; the buyer writes WELCOME5 and the checkout sends the
-- one of the currency being paid in.
CREATE TABLE coupon_amounts (
  whop_id TEXT PRIMARY KEY,                -- Whop promo_... of this currency's code
  coupon_id TEXT NOT NULL REFERENCES coupons(whop_id) ON DELETE CASCADE,
  currency TEXT NOT NULL,
  amount REAL NOT NULL
);
CREATE INDEX coupon_amounts_coupon ON coupon_amounts (coupon_id);

-- What a membership is charged in: it stays in the currency it began in.
ALTER TABLE memberships ADD COLUMN currency TEXT NOT NULL DEFAULT 'USD';
ALTER TABLE memberships ADD COLUMN price REAL;                             -- what the next payment takes
UPDATE memberships SET price = CASE COALESCE(next_tier, tier) WHEN 'plus' THEN 14.99 ELSE 27.99 END;
-- What a membership payment was charged in, and how much (`usd` stays its worth in dollars).
ALTER TABLE membership_payments ADD COLUMN currency TEXT NOT NULL DEFAULT 'USD';
ALTER TABLE membership_payments ADD COLUMN amount REAL;
UPDATE membership_payments SET amount = usd;
INSERT INTO tier_plans (plan_id, tier, currency, price, created_at) VALUES
  ('plan_Spf68IDlY6UO2', 'plus', 'USD', 14.99, unixepoch()),
  ('plan_F1qm6uhWsUFSs', 'premium', 'USD', 27.99, unixepoch());
