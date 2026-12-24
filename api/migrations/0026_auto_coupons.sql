-- 2026-12-24 (#27): coupons given by themselves. A rule (set in the panel's İndirimler ve kuponlar) gives each member it
-- fits a single-use code of their own; the panel's minute cron does it (its src/lib/wizy/auto-coupons.ts).
CREATE TABLE coupon_rules (
  kind TEXT PRIMARY KEY,                   -- 'cart' | 'birthday' | 'winback'
  is_on INTEGER NOT NULL DEFAULT 0,
  type TEXT NOT NULL DEFAULT 'percent',    -- 'percent' | 'flat'
  amount REAL NOT NULL,
  valid_days INTEGER NOT NULL,
  wait INTEGER NOT NULL DEFAULT 0,         -- cart: hours the cart stood still; winback: days since the last order; birthday: 0
  campaign_id INTEGER REFERENCES campaigns(id) -- where its codes are counted now; new terms make a new campaign
);
INSERT INTO coupon_rules (kind, amount, valid_days, wait) VALUES ('cart', 10, 3, 24), ('birthday', 25, 14, 0), ('winback', 20, 14, 60);
ALTER TABLE campaigns ADD COLUMN auto INTEGER NOT NULL DEFAULT 0;
-- when a member's cart last changed; NULL = empty. Carts that stand now count from today.
ALTER TABLE users ADD COLUMN cart_at INTEGER;
UPDATE users SET cart_at = unixepoch() WHERE EXISTS (SELECT 1 FROM cart_lines l WHERE l.user_id = users.id);
