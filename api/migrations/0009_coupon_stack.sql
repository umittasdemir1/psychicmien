-- 2026-12-21: a coupon either comes on top of the shop-wide sale (stack = 1, as before) or is taken off the full price
-- instead of the sale (stack = 0): the buyer then pays the full-price Whop plan less the coupon, and only when that is
-- lower than the sale price (the checkout page decides; panel's İndirimler, D67).
ALTER TABLE campaigns ADD COLUMN stack INTEGER NOT NULL DEFAULT 1;
ALTER TABLE coupons ADD COLUMN stack INTEGER NOT NULL DEFAULT 1;
