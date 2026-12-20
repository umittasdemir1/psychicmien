-- A member's cart, orders and coupons (menu: Orders, Cart, My coupons). They live only here: the browser keeps no copy
-- of a member's data (a guest's cart and lists stay in their browser until they sign in, then move here).

-- The watchlist shows the price change since a reading was added: the price (USD, after the sale) at that moment.
ALTER TABLE member_items ADD COLUMN usd REAL;

-- The cart: at most 4 lines (one Whop payment holds 40 metadata pairs), each a reading, its quantity and the answers.
CREATE TABLE cart_lines (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  line_key TEXT NOT NULL,                  -- the line's own key, made by the page
  listing_id INTEGER NOT NULL,
  qty INTEGER NOT NULL,
  answers TEXT NOT NULL DEFAULT '{}',      -- JSON: the reading form's answers
  pos INTEGER NOT NULL,                    -- order of the lines
  PRIMARY KEY (user_id, line_key)
);

-- Orders paid on the site, written by Whop's webhook (POST /webhooks/whop), one per Whop payment. The member is found
-- by the signed tag the checkout page sends in the payment's metadata, else by the buyer's email. The order stays when
-- the account is deleted (user_id NULL): it is a sales record.
CREATE TABLE orders (
  id TEXT PRIMARY KEY,                     -- Whop payment id (pay_...)
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  email TEXT,                              -- the buyer's email at Whop, lower-cased
  status TEXT NOT NULL,                    -- 'paid' | 'partly_refunded' | 'refunded'
  currency TEXT NOT NULL,                  -- what the buyer paid in, lower-case ISO 4217
  total REAL NOT NULL,                     -- what the buyer paid, in that currency
  refunded REAL NOT NULL DEFAULT 0,        -- USD
  usd_total REAL,
  lines TEXT NOT NULL,                     -- JSON [{ "id": listing id, "qty": n }]
  promo_code_id TEXT,                      -- Whop promo_...
  lang TEXT,
  paid_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX orders_user ON orders (user_id, paid_at);
CREATE INDEX orders_email ON orders (email);

-- Coupons given to members (scripts/coupon.ts): a Whop promo code, copied here with its terms. `everyone` = every member
-- has it; otherwise only the members in member_coupons.
CREATE TABLE coupons (
  code TEXT PRIMARY KEY,                   -- upper-case, as members type it
  whop_id TEXT NOT NULL,                   -- promo_...
  type TEXT NOT NULL,                      -- 'percent' | 'flat'
  amount REAL NOT NULL,
  currency TEXT,                           -- of a flat amount
  listing_id INTEGER,                      -- only for this reading (Whop: one product); NULL = every reading
  expires_at INTEGER,                      -- NULL = no end
  everyone INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX coupons_whop ON coupons (whop_id);

CREATE TABLE member_coupons (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code TEXT NOT NULL REFERENCES coupons(code) ON DELETE CASCADE,
  given_at INTEGER NOT NULL,
  used_at INTEGER,                         -- set by the webhook when an order of this member used it
  PRIMARY KEY (user_id, code)
);
