-- Coupons a member threw out of "My coupons" (a used or expired one), for good. Kept apart from member_coupons so the
-- panel's counts of codes given and used stay as they were; a public code is hidden only for this member.
CREATE TABLE coupon_hidden (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code TEXT NOT NULL REFERENCES coupons(code) ON DELETE CASCADE,
  hidden_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, code)
);
