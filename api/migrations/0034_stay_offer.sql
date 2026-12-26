-- The one-time offer on the cancel screen (#74): when it was taken, and the paid month it was taken in (its discount is
-- on the payment that ends that month).
ALTER TABLE memberships ADD COLUMN offer_at INTEGER;
ALTER TABLE memberships ADD COLUMN offer_start INTEGER;
