-- 2026-12-21: the orders page (/{lang}/orders/) and refund requests.
-- What the buyer sent with each reading (name, birth, country, questions), as JSON [{ "name": ..., ... }] in the
-- order of `lines`; emptied (NULL) 30 days after the payment, as the privacy policy says (index.ts scheduled).
ALTER TABLE orders ADD COLUMN details TEXT;
-- How it was paid: Whop's payment_method_type ('card', 'apple_pay', 'google_pay', ...); never card numbers.
ALTER TABLE orders ADD COLUMN method TEXT;
-- What was given back, in the buyer's own currency (`refunded` stays in USD).
ALTER TABLE orders ADD COLUMN refunded_charged REAL NOT NULL DEFAULT 0;
-- A member asks for a refund from the order's page; the panel answers it (one tap: Whop refunds, its webhook marks
-- the order). At most one open request per order.
CREATE TABLE refund_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id TEXT NOT NULL REFERENCES orders(id),
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,                    -- 'not_received' | 'wrong_order' | 'not_happy' | 'other'
  note TEXT,
  status TEXT NOT NULL DEFAULT 'open',     -- 'open' | 'refunded' | 'declined'
  created_at INTEGER NOT NULL,
  closed_at INTEGER
);
CREATE INDEX refund_requests_order ON refund_requests (order_id);
CREATE UNIQUE INDEX refund_requests_open ON refund_requests (order_id) WHERE status = 'open';
